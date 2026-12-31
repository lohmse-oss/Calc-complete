/* Vorschläge zur Preisgestaltung (KALK-34 und KALK-36, ENTSCHEIDUNGEN Nr. 78 und 79): Rundung, Preisstruktur, Jahrespreise, Staffeln.
 * Nichts davon ändert eine Kalkulation; der Anwender übernimmt oder verwirft. Umsatz und Gross Profit kommen für jeden Vorschlag aus
 * derselben Rechnung: Preisänderungen aus wirkung() in src/ziele.js, andere Mengen aus dem Szenario des Kerns.
 * Browser: window.PZKALKPV, Node: require.
 *
 *   rundungen(P, R)          je Preisbaustein die zulässigen Rundungen mit Wirkung auf Umsatz und GP
 *   zuVieleStellen(P)        Preise von Hand und Staffelpreise mit mehr Nachkommastellen, als der Kunde vorgibt
 *   struktur(P, R)           Preise neu verteilt, sodass Vorgaben des Kunden gelten und der Umsatz erreicht wird
 *   jahrespreise(P)          Preisregeln im Vergleich, mit GP-Marge je Jahr
 *   staffel(P, R, id, o)     kostendeckende Staffel; o = { art, periode, grenzen (Mengen je Periode) }
 *   mengenwirkung(P, R, id, S)  Umsatz und GP bei anderer Menge, mit Staffel S oder ohne
 */
(function (root) {
  'use strict';
  var node = typeof require !== 'undefined';
  var K = root.PZKALK || (node ? require('./kalk-kern.js') : null), Z = root.PZKALKZIEL || (node ? require('./ziele.js') : null), ST = root.PZKALKST || (node ? require('./staffel.js') : null);
  function num(v) { return typeof v === 'number' && isFinite(v) ? v : 0; }
  function zahl(v) { return typeof v === 'number' && isFinite(v); }
  function kopie(x) { return JSON.parse(JSON.stringify(x)); }
  function von(L, id) { return (L || []).filter(function (x) { return x.id === id; })[0]; }
  function einWert(je, jahre) { var w = jahre.map(function (j) { return je[j]; }).filter(zahl); return w.length && w.every(function (x) { return x === w[0]; }) ? w[0] : null; }

  // Vorgaben des Kunden je Preisbaustein aus den Zielvorgaben (Nr. 70)
  function vorgaben(P) {
    var V = {};
    (P.zielvorgaben || []).forEach(function (v) {
      if (!zahl(v.wert) || v.art === 'budget' || !v.preisbaustein) return;
      var o = V[v.preisbaustein] = V[v.preisbaustein] || {};
      if (v.art === 'einzelpreis') o.fest = v.wert; else o.hoechstens = Math.min(o.hoechstens === undefined ? Infinity : o.hoechstens, v.wert);
    });
    return V;
  }
  function budget(P, R) {
    var L = (P.zielvorgaben || []).filter(function (v) { return v.art === 'budget' && zahl(v.wert); }).map(function (v) { return v.zeitraum === 'jahr' ? v.wert * R.laufzeitMonate / 12 : v.wert; });
    return L.length ? Math.min.apply(null, L) : null;
  }
  function stellenKunde(P, p) { var q = von(P.preise, p.id) || p; return zahl(q.nachkommastellen) ? q.nachkommastellen : zahl(P.nachkommastellen) ? P.nachkommastellen : null; }
  function stand(P, R, d) {
    var U = R.ueberleitung, u = U.laufzeitumsatz + d.umsatz, gp = U.grossProfit + d.gp, m = u ? gp / u : null;
    return { umsatz: u, dUmsatz: d.umsatz, gp: gp, dGp: d.gp, gpMarge: m, haeltMindest: !zahl(P.gpMindest) || (m !== null && m >= P.gpMindest - 1e-9) };
  }
  // Wirkung geänderter Preise einzelner Preisbausteine: neu = { id: { Jahr: Preis } }
  function wirkung(P, R, neu) { return stand(P, R, Z.wirkung(R, function (p, j) { return neu[p.id] && zahl(neu[p.id][j]) ? neu[p.id][j] : num(p.preise[j]); })); }

  // ───────────── Rundung ─────────────
  function gerundet(p, jahre, d, art) { var o = {}; jahre.forEach(function (j) { o[j] = zahl(p.preiseRoh[j]) ? K.rundePreis(p.preiseRoh[j], d, art) : null; }); return o; }
  function schluessel(je, jahre) { return jahre.map(function (j) { return je[j]; }).join('|'); }
  function rundungsArten(max) {
    var L = [];
    for (var d = 0; d <= max; d++) L.push([d, undefined], [d, 'auf'], [d, 'ab']);
    return L;
  }
  function rundungenVon(P, R, p, V) {
    var max = stellenKunde(P, p), v = V[p.id] || {}, je = {}, heute = schluessel(p.preise, R.jahre), aus = [];
    rundungsArten(max === null ? 4 : max).forEach(function (a) {
      var preise = gerundet(p, R.jahre, a[0], a[1]), k = schluessel(preise, R.jahre), neu = {}, hoechst = Math.max.apply(null, R.jahre.map(function (j) { return num(preise[j]); }));
      if (je[k]) return;
      je[k] = 1; neu[p.id] = preise;
      if (!(hoechst > 0) || (v.hoechstens !== undefined && hoechst > v.hoechstens + 1e-9)) return;
      aus.push(Object.assign({ stellen: a[0], rundung: a[1] || null, preis: R.jahre.map(function (j) { return preise[j]; }).filter(zahl)[0], aktuell: k === heute }, wirkung(P, R, neu)));
    });
    return aus.sort(function (a, b) { return a.preis - b.preis || a.stellen - b.stellen; });
  }
  function rundungen(P, R) {
    var V = vorgaben(P);
    return R.kostentraeger.filter(function (p) { return p.imLaufzeitumsatz && !p.auto && p.quelle !== 'hand' && p.quelle !== 'staffel' && p.menge > 0 && !(V[p.id] || {}).fest; }).map(function (p) {
      return { id: p.id, name: p.name, einheit: p.einheit, stellenKunde: stellenKunde(P, p), wahl: rundungenVon(P, R, p, V) };
    });
  }
  function nachkommastellen(v) { for (var d = 0; d < 8; d++) if (Math.abs(v * Math.pow(10, d) - Math.round(v * Math.pow(10, d))) < 1e-6) return d; return 8; }
  // Fest eingetragene Preise eines Bausteins: [Wert, Feld, Bezeichnung]
  function festeWerte(p) {
    var S = p.staffel || {}, h = p.preisVonHand, L = [[S.grundpreis, 'staffel.grundpreis', 'Grundpreis']];
    if (zahl(h)) L.push([h, 'preisVonHand', 'Preis von Hand']);
    else Object.keys(h || {}).forEach(function (j) { L.push([h[j], 'preisVonHand.' + j, 'Preis von Hand ' + j]); });
    return L.concat((S.stufen || []).map(function (s, k) { return [s && s.preis, 'staffel.stufen.' + k + '.preis', 'Staffelpreis ' + (k + 1)]; }));
  }
  function zuVieleStellen(P) {
    var L = [];
    (P.preise || []).forEach(function (p, i) {
      var max = stellenKunde(P, p); if (max === null) return;
      festeWerte(p).filter(function (w) { return zahl(w[0]) && nachkommastellen(w[0]) > max; }).forEach(function (w) {
        L.push({ id: p.id, name: p.name || p.id, wert: w[0], gerundet: K.rundePreis(w[0], max), stellen: max, feld: 'preise.' + i + '.' + w[1], was: w[2] });
      });
    });
    return L;
  }

  // ───────────── Preisstruktur ─────────────
  // Feste Preise (Vorgabe des Kunden, Preis von Hand, Staffel) bleiben, Obergrenzen gelten; was dadurch fehlt, tragen die übrigen Preise im
  // Verhältnis ihres Umsatzes. Ziel ist der kalkulierte Umsatz, höchstens das Budget.
  function rollen(P, R) {
    var V = vorgaben(P);
    return R.kostentraeger.filter(function (p) { return p.imLaufzeitumsatz && p.menge > 0; }).map(function (p) {
      var v = V[p.id] || {}, hoechst = Math.max.apply(null, R.jahre.map(function (j) { return num(p.preise[j]); }));
      var fest = v.fest !== undefined ? 'Vorgabe des Kunden' : p.quelle === 'hand' ? 'Preis von Hand' : p.quelle === 'staffel' ? 'Staffelpreis' : p.auto ? 'Einmalpreis' : null;
      return { p: p, fest: fest, wert: v.fest, max: !fest && v.hoechstens !== undefined && hoechst > 0 ? v.hoechstens / hoechst : Infinity, umsatz: p.umsatz, f: 1 };
    });
  }
  function verteile(L, ziel) {
    var frei = L.filter(function (x) { return !x.fest; }), offen = frei.slice(), gebunden = 0;
    L.forEach(function (x) { if (x.fest) gebunden += x.wert !== undefined ? x.wert * x.p.menge : x.umsatz; });
    for (var runde = 0; runde <= frei.length && offen.length; runde++) {
      var basis = offen.reduce(function (s, x) { return s + x.umsatz; }, 0), f = basis > 0 ? Math.max(0, (ziel - gebunden) / basis) : 0, zu = offen.filter(function (x) { return f > x.max + 1e-12; });
      offen.forEach(function (x) { x.f = Math.min(f, x.max); });
      zu.forEach(function (x) { gebunden += x.umsatz * x.max; });
      offen = zu.length ? offen.filter(function (x) { return zu.indexOf(x) < 0; }) : [];
    }
  }
  function strukturPreise(R, x, abrunden) {
    var je = {};
    R.jahre.forEach(function (j) {
      var h = x.p.preise[j]; if (!zahl(h)) { je[j] = null; return; }
      je[j] = x.wert !== undefined ? x.wert : x.fest || x.f === 1 ? h : K.rundePreis(h * x.f, x.p.stellen, abrunden || x.f === x.max ? 'ab' : undefined);
    });
    return je;
  }
  function grundVon(x) { return x.fest ? x.fest : x.f === x.max ? 'Obergrenze' : x.f > 1 + 1e-9 ? 'trägt den Ausgleich' : x.f < 1 - 1e-9 ? 'gesenkt für das Budget' : ''; }
  // Umsatz, ab dem die Mindest-GP-Marge bei heutigen Kosten gehalten ist: GP = Umsatz × (1 − NL) − Kosten
  function umsatzFuerMindestGp(P, R) {
    var U = R.ueberleitung, u = U.laufzeitumsatz; if (!zahl(P.gpMindest) || !u) return null;
    var nl = num(U.nl) / u, kosten = u * (1 - nl) - U.grossProfit, q = 1 - nl - P.gpMindest;
    return q > 0 ? kosten / q : null;
  }
  function strukturZeile(R, x, je) {
    var wert = R.jahre.map(function (j) { return je[j]; }).filter(zahl)[0], neu = R.jahre.some(function (j) { return zahl(je[j]) && Math.abs(je[j] - x.p.preise[j]) > 1e-9; });
    return { id: x.p.id, name: x.p.name, einheit: x.p.einheit, stellen: x.p.stellen, auto: x.p.auto, heute: x.p.preis, vorschlag: wert, preise: je, grund: grundVon(x), geaendert: neu };
  }
  function struktur(P, R) {
    var L = rollen(P, R), b = budget(P, R), kalk = R.kostentraeger.reduce(function (s, p) { return s + (p.imLaufzeitumsatz ? num(p.umsatzKalkuliert) : 0); }, 0), ziel = b === null ? kalk : Math.min(b, kalk), neu = {};
    verteile(L, ziel);
    var zeilen = L.map(function (x) { neu[x.p.id] = strukturPreise(R, x, b !== null && ziel === b); return strukturZeile(R, x, neu[x.p.id]); });
    var S = wirkung(P, R, neu);
    return { zeilen: zeilen, ziel: ziel, budget: b, stand: S, fehlt: Math.max(0, ziel - S.umsatz), ueberBudget: b === null ? 0 : Math.max(0, S.umsatz - b), umsatzMindestGp: umsatzFuerMindestGp(P, R) };
  }

  // ───────────── Jahrespreise ─────────────
  function jahrespreise(P) {
    return K.REGELN.map(function (regel) {
      var Q = kopie(P); Q.preisregel = regel; (Q.preise || []).forEach(function (p) { delete p.preisregel; });
      var R = K.rechne(Q); if (R.gesperrt) return null;
      var M = R.ueberleitung.margeJahr, js = R.jahre.filter(function (j) { return M[j].gpMarge !== null; }), je = {};
      js.forEach(function (j) { je[j] = M[j].gpMarge; });
      var schwach = js.reduce(function (a, j) { return a === null || je[j] < je[a] ? j : a; }, null);
      return Object.assign({ regel: regel, je: je, schwach: schwach, aktuell: regel === (P.preisregel || 'festpreis') && !(P.preise || []).some(function (p) { return p.preisregel && p.preisregel !== regel; }) }, stand(P, R, { umsatz: 0, gp: 0 }));
    }).filter(Boolean);
  }

  // ───────────── Staffeln ─────────────
  // Nötiger Umsatz und Kosten des Preisbausteins bei der Menge f × Planung; Treiber, Fixanteile und Sprungstellen rechnet der Kern
  function messer(P, id) {
    var cache = {};
    return function (f) {
      var k = f.toFixed(6); if (cache[k]) return cache[k];
      var m = {}; m[id] = f; var R = K.rechne(P, { mengen: m, ohneOption: true }), x = R.szenario.kostentraeger[id];
      return (cache[k] = { menge: x.menge, noetig: x.umsatzKalkuliert, kosten: R.szenario.selbstkosten - R.szenario.zinsenSumme - R.szenario.optionen });   // ohne kalkulatorische Zinsen und ohne Optionen wie der Gross Profit
    };
  }
  function perioden(R, periode) { return periode === 'laufzeit' ? 1 : periode === 'monat' ? R.laufzeitMonate : R.laufzeitMonate / 12; }
  function glatt(v) { if (!(v > 0)) return 0; var e = Math.pow(10, Math.max(0, Math.floor(Math.log10(v)) - 1)); return Math.max(1, Math.round(v / e) * e); }
  // Sprungstellen kosten direkt hinter der Grenze am meisten. Der nötige Umsatz sinkt mit der Menge nie: Über einen Abschnitt [a, b] reicht
  // deshalb der Betrag bei b auf die Menge a verteilt. Abschnitte, die über dem gefundenen Höchstwert liegen könnten, werden halbiert.
  var FEIN = 0.0005;
  function stufenpreis(mess, plan, a, b, grund) {
    function bedarf(f) { return mess(f * (1 + 1e-9)).noetig - grund; }
    var max = Math.max(0, bedarf(a) / (plan * a), bedarf(b) / (plan * b)), offen = [[a, b]];
    while (offen.length) {
      var s = offen.pop(), x = s[0], y = s[1], grenze = bedarf(y) / (plan * x), m = (x + y) / 2;
      if (grenze <= max * (1 + 1e-6)) continue;
      if (y - x < x * FEIN) { max = grenze; continue; }
      max = Math.max(max, bedarf(m) / (plan * m)); offen.push([x, m], [m, y]);
    }
    return max;
  }
  function staffelGrenzen(o, jeP) {
    return (o.grenzen && o.grenzen.length ? o.grenzen : [glatt(jeP * 0.9), glatt(jeP * 1.1)]).filter(function (g, i, L) { return g > 0 && L.indexOf(g) === i; }).sort(function (a, b) { return a - b; });
  }
  // Intervall: jede Stufe trägt, was ihr Mengenbereich zusätzlich kostet
  function intervallPreise(mess, plan, anf, enden) {
    var ab = anf[0];
    return enden.map(function (e, i) {
      var x = mess(e).noetig;
      return i ? (x - mess(anf[i]).noetig) / (plan * (e - anf[i])) : stufenpreis(mess, plan, ab, e, 0);
    });
  }
  // Ein höherer Preis in einer höheren Stufe wäre dem Kunden nicht zu vermitteln: Die Stufe davor trägt ihn mit
  function fallend(preise) { return preise.reduceRight(function (L, x) { return [Math.max(x, L.length ? L[0] : 0)].concat(L); }, []); }
  function ueberVorgabe(P, id, S) {
    var h = vorgaben(P)[id] || {}, grenze = h.fest !== undefined ? h.fest : h.hoechstens;
    return grenze !== undefined && S.stufen.some(function (s) { return s.preis > grenze + 1e-9; }) ? grenze : null;
  }
  function staffel(P, R, id, o) {
    var p = von(R.kostentraeger, id), periode = o.periode || 'jahr', n = perioden(R, periode), Q = kopie(P), q = von(Q.preise, id);
    if (!p || !(p.menge > 0) || !q) return null;
    delete q.staffel; delete q.preisVonHand; delete q.baender;
    var mess = messer(Q, id), plan = p.menge, jeP = plan / n, grenzen = staffelGrenzen(o, jeP), F = grenzen.map(function (g) { return g / jeP; }), kunde = stellenKunde(P, p), d = kunde === null ? p.stellen : kunde;
    // Unterste Stufe: kostendeckend ab 90 % ihrer Grenze, darunter braucht der Vertrag eine Mindestmenge
    var ab = F[0] * 0.9, enden = F.concat([F[F.length - 1] * 1.3]), anf = [ab].concat(F), grund = o.art === 'grundpreis' ? K.rundePreis(num(p.preisFix) * plan / n, 0, 'auf') : 0;
    var preise = fallend(o.art === 'intervall' ? intervallPreise(mess, plan, anf, enden) : enden.map(function (e, i) { return stufenpreis(mess, plan, anf[i], e, grund * n); }));
    var S = { art: o.art, periode: periode, stufen: preise.map(function (x, k) { return { ab: k ? grenzen[k - 1] : 0, preis: K.rundePreis(x, d, 'auf') }; }).filter(function (s, k, L) { return !k || s.preis !== L[k - 1].preis; }) };
    if (o.art === 'grundpreis') S.grundpreis = grund;
    return { staffel: S, mindestmenge: Math.ceil(ab * jeP), ueberVorgabe: ueberVorgabe(P, id, S) };
  }
  function mengenwirkung(P, R, id, S, faktoren) {
    var p = von(R.kostentraeger, id), U = R.ueberleitung, u0 = U.laufzeitumsatz, mess = messer(P, id), k1 = mess(1).kosten;
    var I = p.index || null, q = Object.assign({}, von(P.preise, id), { staffel: S || undefined });
    return (faktoren || [0.8, 0.9, 1, 1.1, 1.2]).map(function (f) {
      var m = {}; R.jahre.forEach(function (j) { m[j] = num(p.mengen[j]) * f; });
      var je = S ? K.staffelUmsatz(P, q, m, I).je : null, u = 0, dU = 0, dNl = 0;
      R.jahre.forEach(function (j) {
        var uj = je ? (m[j] > 0 ? je[j].umsatz : 0) : num(p.preise[j]) * m[j], d = uj - num(p.preise[j]) * num(p.mengen[j]);   // ohne Menge kein Grundpreis (Nr. 77)
        u += uj; dU += d; dNl += d * num((p.umlageSatz[j] || {}).nl);
      });
      var gp = U.grossProfit + dU - dNl - (mess(f).kosten - k1), ges = u0 + dU;
      return { faktor: f, menge: p.menge * f, umsatz: u, jeEinheit: u / (p.menge * f), gp: gp, gpMarge: ges ? gp / ges : null, haeltMindest: !zahl(P.gpMindest) || gp / ges >= P.gpMindest - 1e-9 };
    });
  }

  var API = { rundungen: rundungen, zuVieleStellen: zuVieleStellen, nachkommastellen: nachkommastellen, struktur: struktur, jahrespreise: jahrespreise, staffel: staffel, mengenwirkung: mengenwirkung, wirkung: wirkung, einWert: einWert };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PZKALKPV = API;
})(typeof window !== 'undefined' ? window : this);
