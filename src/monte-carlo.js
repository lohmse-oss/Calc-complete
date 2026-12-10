/* Monte-Carlo-Simulation der Kalkulation (KONZEPT-RECHENKERN.md Abschnitt 8, ENTSCHEIDUNGEN Nr. 6).
 * Reine Funktionen ohne Oberfläche; Browser: window.PZKALKMC (lädt nach window.PZKALK), Node: require.
 *
 *   parameterVorschlag(P, o)  unsichere Eingaben mit Spanne (Vorschlag, im Projekt anzupassen): Mengen, Tarifsteigerung, Inflation,
 *                             Krankheitstage, Personalbedarf, Miete, Betriebskosten, Investitionen, Stundensatz Fremdpersonal
 *   simuliere(P, params, o)   o = { n: 500, seed: 4711, sicherheit: 0.9, schwelle, verteilung }
 *     → { n, gueltig, fehler, seed, basis, stat, wahrscheinlichkeit, risikopruefung, preise, einfluss, params, laeufe, hinweise }
 *
 * Zwei Sichten, getrennt ausgewiesen:
 *   Festes Angebot: Die Preise des Angebots bleiben, Mengen und Kosten schwanken. Ergebnis = Umsatz zu festen Preisen − Selbstkosten
 *   − Umlagen (als Anteil am Umsatz wie im Plan). Das Risiko wird nicht als Kosten abgezogen, weil die Simulation es selbst abbildet.
 *   Preissicht: Je Lauf rechnet der Kern die Preise neu; daraus die Preisuntergrenze (Walkaway bei gewählter Sicherheit).
 * Mengen wirken über Treiber und gesetzte Fixanteile auf die Kosten (rechne(P, { mengen })). Abhängigkeiten zwischen Parametern
 * entstehen über die Planung, nicht über Korrelationsannahmen. Ein fester Startwert macht jeden Lauf wiederholbar.
 * Stichprobe, Verteilungen und Einfluss wie src/sensitivitaet.js im Prozessplaner (Latin Hypercube, Spearman); dazu PERT.
 */
(function (root) {
  'use strict';
  var K = root.PZKALK || (typeof require !== 'undefined' ? require('./kalk-kern.js') : null);
  var MENGEN_ARTEN = ['stueck', 'stunde'];

  function ok(v) { return typeof v === 'number' && isFinite(v); }
  function num(v) { return ok(v) ? v : 0; }
  function sum(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s; }
  function cent(v) { return (v < 0 ? -1 : 1) * Math.round(Math.abs(v) * 100 + 1e-7) / 100; }
  function pct(v) { return (v * 100).toFixed(1).replace('.', ',') + ' %'; }

  // ───────────── Zufall und Verteilungen ─────────────
  function rng(seed) { var a = (seed >>> 0) || 1; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  // n × k Matrix; in jeder Spalte liegt genau ein Wert in jedem der n gleich breiten Abschnitte von (0,1)
  function lhs(n, k, zufall) {
    var cols = [], i;
    for (var j = 0; j < k; j++) {
      var perm = []; for (i = 0; i < n; i++) perm.push(i);
      for (i = n - 1; i > 0; i--) { var r = Math.floor(zufall() * (i + 1)), t = perm[i]; perm[i] = perm[r]; perm[r] = t; }
      cols.push(perm.map(function (s) { return (s + zufall()) / n; }));
    }
    var m = []; for (i = 0; i < n; i++) m.push(cols.map(function (c) { return c[i]; }));
    return m;
  }
  function lnGamma(z) {
    var g = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - lnGamma(1 - z);
    z -= 1; var x = 0.99999999999980993; for (var i = 0; i < 8; i++) x += g[i] / (z + i + 1);
    var t = z + 7.5; return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
  }
  function betacf(a, b, x) {
    var qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap; if (Math.abs(d) < 1e-30) d = 1e-30; d = 1 / d; var h = d;
    for (var m = 1; m <= 200; m++) {
      var m2 = 2 * m, aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d;
      var del = d * c; h *= del; if (Math.abs(del - 1) < 1e-12) break;
    }
    return h;
  }
  function betaVerteilung(x, a, b) {
    if (x <= 0) return 0; if (x >= 1) return 1;
    var bt = Math.exp(lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
  }
  function betaQuantil(u, a, b) { var lo = 0, hi = 1; for (var i = 0; i < 60; i++) { var m = (lo + hi) / 2; if (betaVerteilung(m, a, b) < u) lo = m; else hi = m; } return (lo + hi) / 2; }
  // u ∈ (0,1) → Wert in [lo, hi]; 'dreieck' und 'pert' mit dem häufigsten Wert modus (Vorgabe: Basiswert), 'gleich' ohne
  function ausU(p, u, verteilung) {
    var vt = p.verteilung || verteilung || 'dreieck', lo = p.lo, hi = p.hi, w = hi - lo, m = Math.min(hi, Math.max(lo, ok(p.modus) ? p.modus : p.basis)), v;
    if (!(w > 0)) return lo;
    if (vt === 'gleich') v = lo + u * w;
    else if (vt === 'pert') { var al = 1 + 4 * (m - lo) / w, be = 1 + 4 * (hi - m) / w; v = lo + betaQuantil(u, al, be) * w; }
    else { var c = (m - lo) / w; v = u < c ? lo + Math.sqrt(u * w * (m - lo)) : hi - Math.sqrt((1 - u) * w * (hi - m)); }
    return Math.min(hi, Math.max(lo, v));
  }
  function quantil(sortiert, q) { if (!sortiert.length) return null; var x = (sortiert.length - 1) * q, i = Math.floor(x), f = x - i; return i + 1 < sortiert.length ? sortiert[i] * (1 - f) + sortiert[i + 1] * f : sortiert[i]; }
  function statistik(werte) {
    var v = werte.filter(ok).sort(function (a, b) { return a - b; }); if (!v.length) return null;
    var n = v.length, mw = sum(v) / n, sd = Math.sqrt(v.reduce(function (a, b) { return a + (b - mw) * (b - mw); }, 0) / Math.max(1, n - 1));
    return { n: n, mittel: mw, sd: sd, min: v[0], max: v[n - 1], p5: quantil(v, 0.05), p10: quantil(v, 0.1), p50: quantil(v, 0.5), p90: quantil(v, 0.9), p95: quantil(v, 0.95) };
  }
  function raenge(v) {
    var ix = v.map(function (x, i) { return i; }).sort(function (a, b) { return v[a] - v[b]; }), r = new Array(v.length), i = 0;
    while (i < ix.length) { var j = i; while (j + 1 < ix.length && v[ix[j + 1]] === v[ix[i]]) j++; var m = (i + j) / 2 + 1; for (var k = i; k <= j; k++) r[ix[k]] = m; i = j + 1; }
    return r;
  }
  function pearson(a, b) {
    var n = a.length; if (n < 3) return 0;
    var ma = sum(a) / n, mb = sum(b) / n, sab = 0, saa = 0, sbb = 0;
    for (var i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) * (a[i] - ma); sbb += (b[i] - mb) * (b[i] - mb); }
    return saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : 0;
  }
  function spearman(a, b) { return pearson(raenge(a), raenge(b)); }

  // ───────────── Parameter ─────────────
  // art 'faktor': Basis 1, 1,1 = +10 %; 'delta': Basis 0, wird addiert (Prozentpunkte als Anteil); 'wert': ersetzt den Wert
  function mengenBausteine(P) {
    return (P.preise || []).filter(function (p) { return MENGEN_ARTEN.indexOf(p.art || 'stueck') >= 0 && (p.status || 'plan') === 'plan' && !p.option; });
  }
  function parameterVorschlag(P, o) {
    o = o || {}; var sp = ok(o.spanneMenge) ? o.spanneMenge : 0.1, out = [];
    function add(p) { p.modus = ok(p.modus) ? p.modus : p.basis; out.push(p); }
    add({ id: 'menge.alle', label: 'Alle Leistungsmengen', gruppe: 'Mengen', art: 'faktor', basis: 1, lo: 1 - sp, hi: 1 + sp });
    if (o.einzeln) mengenBausteine(P).forEach(function (p) { add({ id: 'menge.pb.' + p.id, label: 'Menge ' + (p.name || p.id), gruppe: 'Mengen', art: 'faktor', basis: 1, lo: 1 - sp, hi: 1 + sp }); });
    add({ id: 'tarif', label: 'Tarifsteigerung je Jahr', gruppe: 'Personal', art: 'delta', basis: 0, lo: -0.005, hi: 0.015 });
    add({ id: 'personal', label: 'Personalbedarf (Leistungsgrad)', gruppe: 'Personal', art: 'faktor', basis: 1, lo: 0.95, hi: 1.1 });
    var kr = ok((P.kalender || {}).krankheit) ? P.kalender.krankheit : 10;
    add({ id: 'krankheit', label: 'Krankheitstage je MA', gruppe: 'Personal', art: 'wert', basis: kr, lo: Math.max(0, kr - 2), hi: kr + 5 });
    add({ id: 'inflation', label: 'Inflation je Jahr', gruppe: 'Sachkosten', art: 'delta', basis: 0, lo: -0.01, hi: 0.02 });
    var bl = {}; (P.positionen || []).forEach(function (p) { bl[p.block] = 1; });
    if (bl.miete) add({ id: 'block.miete', label: 'Mietpreise', gruppe: 'Sachkosten', art: 'faktor', basis: 1, lo: 0.95, hi: 1.1 });
    if (bl.opex) add({ id: 'block.opex', label: 'Betriebskosten (Leasing, Energie)', gruppe: 'Sachkosten', art: 'faktor', basis: 1, lo: 0.9, hi: 1.2 });
    if ((P.capex || []).length) add({ id: 'capex', label: 'Investitionspreise', gruppe: 'Sachkosten', art: 'faktor', basis: 1, lo: 0.95, hi: 1.15 });
    if ((P.personal || []).some(function (f) { return f.herkunft === 'fremd'; })) add({ id: 'fremdsatz', label: 'Stundensatz Fremdpersonal', gruppe: 'Personal', art: 'faktor', basis: 1, lo: 0.97, hi: 1.08 });
    return out;
  }
  function skaliere(x, f) {
    if (ok(x)) return x * f;
    if (x && typeof x === 'object') { var o = {}; Object.keys(x).forEach(function (k) { o[k] = ok(x[k]) ? x[k] * f : x[k]; }); return o; }
    return x;
  }
  function addiere(x, d) {
    if (x === undefined || x === null) return d;
    if (ok(x)) return x + d;
    if (typeof x === 'object') { var o = {}; Object.keys(x).forEach(function (k) { o[k] = ok(x[k]) ? x[k] + d : x[k]; }); return o; }
    return x;
  }
  // wendet einen Wert auf die Projektkopie c an; Mengen gehen als Faktor je Preisbaustein in m (rechne(P, { mengen }))
  function wende(c, m, p, v) {
    var t = p.id.split('.');
    if (t[0] === 'menge') {
      (t[1] === 'alle' ? mengenBausteine(c) : (c.preise || []).filter(function (q) { return q.id === t.slice(2).join('.'); }))
        .forEach(function (q) { m[q.id] = (m[q.id] || 1) * v; });
    } else if (p.id === 'tarif') {
      var L = c.lohn = c.lohn || {};
      L.steigerungStandard = addiere(L.steigerungStandard, v); L.steigerungOverhead = addiere(L.steigerungOverhead, v);
      Object.keys(L.steigerung || {}).forEach(function (lg) { L.steigerung[lg] = addiere(L.steigerung[lg], v); });
    } else if (p.id === 'inflation') { c.kalender = c.kalender || {}; c.kalender.inflation = addiere(c.kalender.inflation, v); }
    else if (p.id === 'krankheit') { c.kalender = c.kalender || {}; c.kalender.krankheit = v; }
    else if (p.id === 'personal') {
      (c.personal || []).forEach(function (f) { ['fteBrutto', 'fteNetto', 'stunden'].forEach(function (k) { if (f[k] !== undefined && f[k] !== null) f[k] = skaliere(f[k], v); }); });
    } else if (t[0] === 'block') (c.positionen || []).forEach(function (q) { if (q.block === t[1]) q.preisMonat = skaliere(q.preisMonat, v); });
    else if (p.id === 'capex') (c.capex || []).forEach(function (q) { q.preis = skaliere(q.preis, v); if (q.restwert !== undefined) q.restwert = skaliere(q.restwert, v); });
    else if (p.id === 'fremdsatz') (c.personal || []).forEach(function (f) { if (f.herkunft === 'fremd') f.stundensatz = skaliere(f.stundensatz, v); });
  }

  // ───────────── Simulation ─────────────
  function simuliere(P, params, o) {
    o = o || {}; params = (params || parameterVorschlag(P)).filter(function (p) { return p.an !== false && p.hi > p.lo; });
    var n = Math.max(2, Math.min(20000, Math.round(o.n || 500))), seed = o.seed === undefined ? 4711 : o.seed, sich = ok(o.sicherheit) ? o.sicherheit : 0.9;
    var schwelle = ok(o.schwelle) ? o.schwelle : (ok(P.risikoschwelle) ? P.risikoschwelle : null), hinweise = [];
    var R0 = K.rechne(P);
    if (R0.gesperrt) return { gesperrt: true, fehler: R0.fehler };
    var jahre = R0.jahre, lzu0 = R0.laufzeitumsatz.angebot, uml0 = 0, ris0 = 0, kost0 = 0;
    jahre.forEach(function (j) { K.BLOECKE.forEach(function (b) { uml0 += R0.bloecke[b][j].umlagen; ris0 += R0.bloecke[b][j].risiko; kost0 += R0.bloecke[b][j].kosten; }); });
    var uq = lzu0 ? uml0 / lzu0 : 0, ebitaPlan = R0.ueberleitung.ebita, ziel = ok(P.zielmarge) ? P.zielmarge : null;
    var lzuPB = R0.kostentraeger.filter(function (p) { return p.imLaufzeitumsatz; }), kalkPB = lzuPB.filter(function (p) { return p.quelle === 'kalkulation' && p.menge > 0; });

    var js = JSON.stringify(P), U = lhs(n, params.length, rng(seed)), X = params.map(function () { return []; });
    var Y = { umsatz: [], selbstkosten: [], umlagen: [], ergebnis: [], marge: [] }, PR = {}, fehler = 0;
    kalkPB.forEach(function (p) { PR[p.id] = { walkaway: [], preis: [], selbstkosten: [] }; });
    for (var i = 0; i < n; i++) {
      var c = JSON.parse(js), m = {}, xs = params.map(function (p, k) { var v = ausU(p, U[i][k], o.verteilung); wende(c, m, p, v); return v; });
      var R = K.rechne(c, { mengen: m });
      if (R.gesperrt) { fehler++; continue; }
      var sz = R.szenario, ums = 0;
      lzuPB.forEach(function (p) { jahre.forEach(function (j) { ums += num(p.preise[j]) * num(sz.mengen[p.id][j]); }); });
      var ul = ums * uq, erg = ums - sz.selbstkosten - ul;
      xs.forEach(function (v, k) { X[k].push(v); });
      Y.umsatz.push(ums); Y.selbstkosten.push(sz.selbstkosten); Y.umlagen.push(ul); Y.ergebnis.push(erg); Y.marge.push(ums ? erg / ums : null);
      kalkPB.forEach(function (p) { var q = sz.kostentraeger[p.id]; PR[p.id].walkaway.push(q.walkawayJeEinheit); PR[p.id].preis.push(q.preisKalkuliert); PR[p.id].selbstkosten.push(q.selbstkostenJeEinheit); });
    }

    var stat = {}; Object.keys(Y).forEach(function (k) { stat[k] = statistik(Y[k]); });
    var g = Y.ergebnis.length;
    function anteil(f) { return g ? Y.ergebnis.filter(function (e, i) { return f(e, Y.marge[i]); }).length / g : null; }
    var w = {
      zielVerfehlt: ziel === null ? null : anteil(function (e, mg) { return mg !== null && mg < ziel; }),
      verlust: anteil(function (e) { return e < 0; }),
      risikoAufgebraucht: anteil(function (e) { return e < ebitaPlan; })
    };
    var sortE = Y.ergebnis.slice().sort(function (a, b) { return a - b; }), eQ = quantil(sortE, 1 - sich), bedarf = eQ === null ? null : Math.max(0, ebitaPlan + ris0 - eQ);
    var rp = { risikoBetrag: ris0, risikosatz: lzu0 ? ris0 / lzu0 : null, ebitaPlan: ebitaPlan, ergebnisOhneRisiko: ebitaPlan + ris0, zielmarge: ziel, sicherheit: sich,
      ergebnisBeiSicherheit: eQ, puffer: bedarf, pufferReicht: bedarf === null ? null : bedarf <= ris0 + 0.005,
      noetigerRisikosatz: bedarf === null || !lzu0 ? null : bedarf / lzu0, wahrscheinlichkeitZielVerfehlt: w.zielVerfehlt, schwelle: schwelle,
      urteil: schwelle === null || w.zielVerfehlt === null ? null : (w.zielVerfehlt <= schwelle ? 'ausreichend' : 'anpassen') };
    var preise = kalkPB.map(function (p) {
      var wa = PR[p.id].walkaway.filter(ok).sort(function (a, b) { return a - b; }), sk = PR[p.id].selbstkosten.filter(ok).sort(function (a, b) { return a - b; });
      var ug = wa.length ? cent(quantil(wa, sich)) : null, skq = sk.length ? quantil(sk, sich) : null;
      return { id: p.id, name: p.name, preis: p.preis, walkaway: p.preisWalkaway, preisuntergrenze: ug, selbstkostenBeiSicherheit: skq,
        spielraum: ug === null || !ok(p.preis) ? null : p.preis - ug, spielraumBisSelbstkosten: skq === null || !ok(p.preis) ? null : p.preis - skq,
        stat: { walkaway: statistik(PR[p.id].walkaway), preis: statistik(PR[p.id].preis), selbstkosten: statistik(PR[p.id].selbstkosten) } };
    });
    var einfluss = params.map(function (p, k) { return { id: p.id, label: p.label, gruppe: p.gruppe, rho: spearman(X[k], Y.ergebnis), anteil: 0 }; });
    var s2 = sum(einfluss.map(function (r) { return r.rho * r.rho; }));
    einfluss.forEach(function (r) { r.anteil = s2 > 0 ? r.rho * r.rho / s2 : 0; });
    einfluss.sort(function (a, b) { return Math.abs(b.rho) - Math.abs(a.rho); });

    // Hinweise
    var vt = P.verteilung || {}, reagiert = Object.keys(vt).some(function (id) { var v = vt[id] || {}; return v.treiber || (ok(v.fix) && v.fix < 1 && v.anteile); });
    if (params.some(function (p) { return p.id.indexOf('menge.') === 0; }) && !reagiert) hinweise.push('Ohne Treiber und ohne gesetzten Fixanteil reagieren die Kosten nicht auf die Menge: Das Ergebnis schwankt nur über den Umsatz');
    if (ziel === null) hinweise.push('Zielmarge der Gesellschaft fehlt: Die Wahrscheinlichkeit, sie zu verfehlen, ist nicht bestimmt');
    if (schwelle === null) hinweise.push('Schwelle für die Risikoprüfung ist noch nicht festgelegt (offener Wert zu Nr. 6)');
    else if (rp.urteil === 'anpassen') hinweise.push('Zielmarge wird in ' + pct(w.zielVerfehlt) + ' der Läufe verfehlt (Schwelle ' + pct(schwelle) + '): Risikosatz begründet anpassen');
    if (fehler) hinweise.push(fehler + ' Läufe mit Eingabefehlern verworfen');

    return { n: n, gueltig: g, fehler: fehler, seed: seed, sicherheit: sich,
      basis: { laufzeitumsatz: lzu0, selbstkosten: kost0, umlagen: uml0, umlagenQuote: uq, risiko: ris0, ebita: ebitaPlan, marge: R0.ueberleitung.marge },
      stat: stat, wahrscheinlichkeit: w, risikopruefung: rp, preise: preise, einfluss: einfluss,
      params: params.map(function (p) { return { id: p.id, label: p.label, gruppe: p.gruppe, art: p.art, basis: p.basis, lo: p.lo, modus: p.modus, hi: p.hi, verteilung: p.verteilung || o.verteilung || 'dreieck' }; }),
      laeufe: { X: X, Y: Y }, hinweise: hinweise };
  }

  var API = { parameterVorschlag: parameterVorschlag, simuliere: simuliere, wende: wende, rng: rng, lhs: lhs, ausU: ausU, betaVerteilung: betaVerteilung, betaQuantil: betaQuantil,
    quantil: quantil, statistik: statistik, spearman: spearman };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PZKALKMC = API;
})(typeof window !== 'undefined' ? window : this);
