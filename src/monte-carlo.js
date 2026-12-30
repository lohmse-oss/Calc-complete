/* Monte-Carlo-Simulation der Kalkulation (KONZEPT-RECHENKERN.md Abschnitt 8, ENTSCHEIDUNGEN Nr. 6).
 * Reine Funktionen ohne Oberfläche; Browser: window.PZKALKMC (lädt nach window.PZKALK und window.PZKALKRISIKO), Node: require.
 *
 * Die Simulation prüft den pauschalen Risikosatz. Sie steht in der Risikoansicht nach Kipppunkten, Tornado und Szenarien
 * (src/risiko.js) und bewertet jeden Lauf mit derselben Funktion wie diese (risiko.lauf: festes Angebot mit Vertragsmechanik).
 *
 *   simuliere(P, params, o)   o = { n: 500, seed: 4711, sicherheit: 0.9, schwelle, verteilung, ereignisse, korrelationen }
 *     → { n, gueltig, fehler, seed, basis, stat, wahrscheinlichkeit, risikopruefung, preise, einfluss, ereignisse, korrelationen,
 *         params, laeufe, hinweise }
 *   Ohne params: Vorschlag und Spannen der Projektakte (risiko.parameter). Ohne o.ereignisse: P.risiko.ereignisse.
 *   Ohne o.korrelationen: P.risiko.korrelationen, sonst der Vorschlag Tarif ↔ Inflation 0,5.
 *
 * Zwei Sichten, getrennt ausgewiesen:
 *   Festes Angebot: Die Preise des Angebots bleiben (mit Gleitklausel, Mengenbändern und Mindestmengen), Mengen und Kosten
 *   schwanken, Ereignisse treten mit ihrer Wahrscheinlichkeit ein. Ergebnis = Umsatz − Selbstkosten − Umlagen (als Anteil am
 *   Umsatz wie im Plan). Das Risiko wird nicht als Kosten abgezogen, weil die Simulation es selbst abbildet.
 *   Preissicht: Je Lauf rechnet der Kern die Preise neu; daraus die Preisuntergrenze (Walkaway bei gewählter Sicherheit).
 * Urteil zum Risikosatz (ausreichend/anpassen) nur, wenn Zielmarge und Schwelle gesetzt sind und alle Spannen aus der
 * Nachkalkulation stammen; sonst gilt das Ergebnis „bei diesen Annahmen“ (risikopruefung.grundlage = 'annahmen').
 * Korrelationen als Rangkorrelation über eine Gauß-Copula auf der Latin-Hypercube-Stichprobe. Ein fester Startwert macht jeden
 * Lauf wiederholbar. Stichprobe, Verteilungen und Einfluss wie src/sensitivitaet.js im Prozessplaner (Latin Hypercube, Spearman); dazu PERT.
 */
(function (root) {
  'use strict';
  var K = root.PZKALK || (typeof require !== 'undefined' ? require('./kalk-kern.js') : null);
  var RS = root.PZKALKRISIKO || (typeof require !== 'undefined' ? require('./risiko.js') : null);
  var KORRELATION_VORSCHLAG = [{ a: 'tarif', b: 'inflation', rho: 0.5 }];

  function ok(v) { return typeof v === 'number' && isFinite(v); }
  function num(v) { return ok(v) ? v : 0; }
  function sum(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s; }
  function cent(v, d) { var f = Math.pow(10, typeof d === 'number' ? d : 2); return (v < 0 ? -1 : 1) * Math.round(Math.abs(v) * f + 1e-7) / f; }   // Stellen wie der Preis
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

  // ───────────── Korrelation (Gauß-Copula) ─────────────
  function normVerteilung(x) {   // Φ(x), Abramowitz-Stegun 7.1.26 (Fehler unter 1,5e-7)
    var z = Math.abs(x) / Math.SQRT2, t = 1 / (1 + 0.3275911 * z);
    var e = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
    return x >= 0 ? 0.5 * (1 + e) : 0.5 * (1 - e);
  }
  function normQuantil(p) {   // Φ⁻¹(p) nach Acklam
    var a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.3577518672690, -30.66479806614716, 2.506628277459239];
    var b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
    var c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    var d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416], q, r;
    p = Math.min(1 - 1e-12, Math.max(1e-12, p));
    if (p < 0.02425) { q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    if (p > 1 - 0.02425) { q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    q = p - 0.5; r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }
  function cholesky(A) {
    var n = A.length, L = A.map(function () { return new Array(n).fill(0); });
    for (var i = 0; i < n; i++) for (var j = 0; j <= i; j++) {
      var s = A[i][j]; for (var k = 0; k < j; k++) s -= L[i][k] * L[j][k];
      if (i === j) { if (s <= 1e-10) return null; L[i][i] = Math.sqrt(s); } else L[i][j] = s / L[j][j];
    }
    return L;
  }
  // Korrelationen auf die Spalten der Stichprobe U legen (Gauß-Copula); gibt die verwendeten Paare und Hinweise zurück.
  // Die Rangkorrelation ρ_s wird in die Korrelation der Normalverteilung umgerechnet: r = 2·sin(π·ρ_s/6).
  function korreliere(U, params, paare) {
    var ids = params.map(function (p) { return p.id; }), genutzt = [], hinweise = [];
    (paare || []).forEach(function (k) {
      var a = ids.indexOf(k.a), b = ids.indexOf(k.b);
      if (a < 0 || b < 0 || a === b || !ok(k.rho) || Math.abs(k.rho) > 1) { if (!(a < 0 || b < 0)) hinweise.push('Korrelation ' + k.a + ' ↔ ' + k.b + ' ungültig, nicht verwendet'); return; }
      if (k.rho !== 0) genutzt.push({ a: k.a, b: k.b, rho: k.rho, i: a, j: b });
    });
    if (!genutzt.length) return { paare: [], hinweise: hinweise };
    var spalten = []; genutzt.forEach(function (g) { [g.i, g.j].forEach(function (s) { if (spalten.indexOf(s) < 0) spalten.push(s); }); });
    var A = spalten.map(function (s, x) { return spalten.map(function (t, y) { return x === y ? 1 : 0; }); });
    genutzt.forEach(function (g) { var x = spalten.indexOf(g.i), y = spalten.indexOf(g.j), r = 2 * Math.sin(Math.PI * g.rho / 6); A[x][y] = A[y][x] = r; });
    var L = cholesky(A);
    if (!L) { hinweise.push('Korrelationen widersprechen sich (Matrix nicht positiv definit), nicht verwendet'); return { paare: [], hinweise: hinweise }; }
    U.forEach(function (zeile) {
      var z = spalten.map(function (s) { return normQuantil(zeile[s]); });
      spalten.forEach(function (s, x) { var v = 0; for (var y = 0; y <= x; y++) v += L[x][y] * z[y]; zeile[s] = Math.min(1 - 1e-12, Math.max(1e-12, normVerteilung(v))); });
    });
    return { paare: genutzt.map(function (g) { return { a: g.a, b: g.b, rho: g.rho }; }), hinweise: hinweise };
  }

  // Preisbausteine mit Preisuntergrenze: kalkulierte und von Hand gesetzte Preise im Laufzeitumsatz
  function mitUntergrenze(p) { return p.imLaufzeitumsatz && (p.quelle === 'kalkulation' || p.quelle === 'hand') && p.menge > 0; }
  // Ändert sich der Preis je Jahr (Gleitklausel, Preis je Jahr), zählt für die Preisuntergrenze das Mittel über die Laufzeit
  function mittlererPreis(p) {
    var W = Object.keys(p.preise || {}).map(function (j) { return p.preise[j]; }).filter(ok);
    return W.every(function (w) { return w === W[0]; }) || !(p.menge > 0) || !ok(p.umsatz) ? p.preis : p.umsatz / p.menge;
  }

  // ───────────── Simulation ─────────────
  function simuliere(P, params, o) {
    o = o || {};
    var pr = params ? { params: params, fehler: [], hinweise: [] } : RS.parameter(P, o);
    var ev = o.ereignisse ? { liste: o.ereignisse, fehler: [], hinweise: [] } : RS.ereignisse(P);
    if (pr.fehler.length || ev.fehler.length) return { gesperrt: true, fehler: pr.fehler.concat(ev.fehler) };
    params = pr.params.filter(function (p) { return p.an !== false && p.hi > p.lo; });
    var E = ev.liste, n = Math.max(2, Math.min(20000, Math.round(o.n || 500))), seed = o.seed === undefined ? 4711 : o.seed, sich = ok(o.sicherheit) ? o.sicherheit : 0.9;
    var schwelle = ok(o.schwelle) ? o.schwelle : (ok(P.risikoschwelle) ? P.risikoschwelle : null), hinweise = pr.hinweise.concat(ev.hinweise);
    var B = RS.basis(P);
    if (B.gesperrt) return B;
    var jahre = B.jahre, lzu0 = B.laufzeitumsatz, ris0 = B.risiko, ebitaPlan = B.ebita, ziel = ok(P.zielmarge) ? P.zielmarge : null;
    var kalkPB = B.R0.kostentraeger.filter(mitUntergrenze);

    var U = lhs(n, params.length + E.length, rng(seed)), X = params.map(function () { return []; }), EX = E.map(function () { return []; });
    var korr = korreliere(U, params, o.korrelationen || (P.risiko && P.risiko.korrelationen) || KORRELATION_VORSCHLAG);
    hinweise = hinweise.concat(korr.hinweise);
    var Y = { umsatz: [], selbstkosten: [], umlagen: [], ergebnis: [], marge: [] }, PR = {}, fehler = 0, bJ = 0, bAus = 0;
    kalkPB.forEach(function (p) { PR[p.id] = { untergrenze: [], walkaway: [], preis: [], selbstkosten: [] }; });
    for (var i = 0; i < n; i++) {
      var xs = params.map(function (p, k) { return ausU(p, U[i][k], o.verteilung); });
      var an = E.filter(function (e, k) { return U[i][params.length + k] < e.wahrscheinlichkeit; });
      var L = RS.lauf(B, params, xs, an);
      if (!L) { fehler++; continue; }
      xs.forEach(function (v, k) { X[k].push(v); });
      E.forEach(function (e, k) { EX[k].push(an.indexOf(e) >= 0 ? 1 : 0); });
      Y.umsatz.push(L.umsatz); Y.selbstkosten.push(L.selbstkosten); Y.umlagen.push(L.umlagen); Y.ergebnis.push(L.ergebnis); Y.marge.push(L.marge);
      bJ += L.baender.jahre; bAus += L.baender.ausserhalb;
      kalkPB.forEach(function (p) { var q = L.szenario.kostentraeger[p.id]; PR[p.id].untergrenze.push(q.untergrenzeJeEinheit); PR[p.id].walkaway.push(q.walkawayJeEinheit); PR[p.id].preis.push(q.preisKalkuliert); PR[p.id].selbstkosten.push(q.selbstkostenJeEinheit); });
    }

    var stat = {}; Object.keys(Y).forEach(function (k) { stat[k] = statistik(Y[k]); });
    var g = Y.ergebnis.length;
    function anteil(f) { return g ? Y.ergebnis.filter(function (e, i) { return f(e, Y.marge[i]); }).length / g : null; }
    var w = {
      zielVerfehlt: ziel === null ? null : anteil(function (e, mg) { return mg !== null && mg < ziel; }),
      verlust: anteil(function (e) { return e < 0; }),
      risikoAufgebraucht: anteil(function (e) { return e < ebitaPlan; })
    };
    var gl = RS.grundlage(params), sortE = Y.ergebnis.slice().sort(function (a, b) { return a - b; }), eQ = quantil(sortE, 1 - sich), bedarf = eQ === null ? null : Math.max(0, ebitaPlan + ris0 - eQ);
    var rp = { risikoBetrag: ris0, risikosatz: lzu0 ? ris0 / lzu0 : null, ebitaPlan: ebitaPlan, ergebnisOhneRisiko: ebitaPlan + ris0, zielmarge: ziel, sicherheit: sich,
      ergebnisBeiSicherheit: eQ, puffer: bedarf, pufferReicht: bedarf === null ? null : bedarf <= ris0 + 0.005,
      noetigerRisikosatz: bedarf === null || !lzu0 ? null : bedarf / lzu0, wahrscheinlichkeitZielVerfehlt: w.zielVerfehlt, schwelle: schwelle,
      grundlage: gl.kalibriert ? 'nachkalkulation' : 'annahmen', gruende: gl.gruende,
      urteil: !gl.kalibriert || schwelle === null || w.zielVerfehlt === null ? null : (w.zielVerfehlt <= schwelle ? 'ausreichend' : 'anpassen') };
    // Preisuntergrenze ohne Risikozuschlag (Nr. 95): Eingetretenes Risiko steckt je Lauf schon in den Kosten (Nr. 6)
    var preise = kalkPB.map(function (p) {
      var wa = PR[p.id].untergrenze.filter(ok).sort(function (a, b) { return a - b; }), sk = PR[p.id].selbstkosten.filter(ok).sort(function (a, b) { return a - b; });
      var ug = wa.length ? cent(quantil(wa, sich), p.stellen) : null, skq = sk.length ? quantil(sk, sich) : null;
      var preis = mittlererPreis(p);
      return { id: p.id, name: p.name, preis: preis, walkaway: p.preisWalkaway, preisuntergrenze: ug, selbstkostenBeiSicherheit: skq,
        spielraum: ug === null || !ok(preis) ? null : preis - ug, spielraumBisSelbstkosten: skq === null || !ok(preis) ? null : preis - skq,
        stat: { walkaway: statistik(PR[p.id].walkaway), preis: statistik(PR[p.id].preis), selbstkosten: statistik(PR[p.id].selbstkosten) } };
    });
    var einfluss = params.map(function (p, k) { return { id: p.id, label: p.label, gruppe: p.gruppe, typ: 'parameter', rho: spearman(X[k], Y.ergebnis), anteil: 0 }; })
      .concat(E.map(function (e, k) { return { id: e.id, label: e.label, gruppe: 'Ereignisse', typ: 'ereignis', rho: spearman(EX[k], Y.ergebnis), anteil: 0 }; }));
    var s2 = sum(einfluss.map(function (r) { return r.rho * r.rho; }));
    einfluss.forEach(function (r) { r.anteil = s2 > 0 ? r.rho * r.rho / s2 : 0; });
    einfluss.sort(function (a, b) { return Math.abs(b.rho) - Math.abs(a.rho); });
    var ereignisseAus = E.map(function (e, k) {
      var mit = [], ohne = []; EX[k].forEach(function (x, i) { (x ? mit : ohne).push(Y.ergebnis[i]); });
      return { id: e.id, label: e.label, wahrscheinlichkeit: e.wahrscheinlichkeit, eingetreten: g ? mit.length / g : null,
        wirkung: mit.length && ohne.length ? sum(mit) / mit.length - sum(ohne) / ohne.length : null };
    });

    // Hinweise
    var vt = P.verteilung || {}, reagiert = Object.keys(vt).some(function (id) { var v = vt[id] || {}; return v.treiber || (ok(v.fix) && v.fix < 1 && (v.anteile || v.schluessel || v.wie)); });
    if (params.some(function (p) { return p.id.indexOf('menge.') === 0; }) && !reagiert) hinweise.push('Ohne Treiber und ohne gesetzten Fixanteil reagieren die Kosten nicht auf die Menge: Das Ergebnis schwankt nur über den Umsatz');
    if (ziel === null) hinweise.push('Ziel-EBITA-Marge der Gesellschaft fehlt: Die Wahrscheinlichkeit, sie zu verfehlen, ist nicht bestimmt');
    if (!gl.kalibriert) hinweise.push('Ergebnis bei diesen Annahmen (' + gl.gruende.join(', ') + '): kein Urteil zum Risikosatz, bis die Spannen aus der Nachkalkulation stammen');
    else if (schwelle === null) hinweise.push('Schwelle für die Risikoprüfung ist noch nicht festgelegt (offener Wert zu Nr. 6)');
    else if (rp.urteil === 'anpassen') hinweise.push('Ziel-EBITA-Marge wird in ' + pct(w.zielVerfehlt) + ' der Läufe verfehlt (Schwelle ' + pct(schwelle) + '): Risikosatz begründet anpassen');
    if (bAus) hinweise.push('In ' + pct(bAus / bJ) + ' der Jahre mit Mengenbändern liegt die Menge außerhalb aller Bänder: Dort gilt der Angebotspreis, im Vertrag würde neu verhandelt');
    if (fehler) hinweise.push(fehler + ' Läufe mit Eingabefehlern verworfen');

    return { n: n, gueltig: g, fehler: fehler, seed: seed, sicherheit: sich,
      basis: { laufzeitumsatz: lzu0, selbstkosten: B.selbstkosten, umlagen: B.umlagen, umlagenQuote: B.umlagenQuote, risiko: ris0, ebita: ebitaPlan, marge: B.marge },
      stat: stat, wahrscheinlichkeit: w, risikopruefung: rp, preise: preise, einfluss: einfluss, ereignisse: ereignisseAus, korrelationen: korr.paare,
      params: params.map(function (p) { return { id: p.id, label: p.label, gruppe: p.gruppe, art: p.art, basis: p.basis, lo: p.lo, modus: p.modus, hi: p.hi,
        verteilung: p.verteilung || o.verteilung || 'dreieck', quelle: p.quelle || 'projekt' }; }),
      laeufe: { X: X, E: EX, Y: Y }, hinweise: hinweise };
  }

  // ───────────── Risikosatz aus der Simulation vorschlagen (ENTSCHEIDUNGEN Nr. 31) ─────────────
  // Die Simulation nennt den nötigen Risikobetrag (puffer): so viel, dass das Ergebnis bei der gewählten Sicherheit das geplante
  // EBITA hält. Gesucht ist der Standard-Risikosatz der Gesellschaft (saetze.standard.risiko), bei dem die Kalkulation genau diesen
  // Betrag als Risiko enthält. Kostenblöcke und Positionen mit eigenem Risikosatz oder Handling behalten ihren Satz; ihr Risiko zählt mit.
  // Halbierung auf 0 … Obergrenze (Gewinn + Risiko + Umlagen < 95 %), aufgerundet auf 0,01 %. Der Betrag bleibt bei höherem Satz
  // nahezu gleich (die Streuung des Ergebnisses hängt kaum vom Preis ab); eine neue Simulation bestätigt ihn.
  //   → { satz, bisher, betrag, ziel, satzLaufzeit, erreichbar, folgen, grund }
  // Obergrenze (Block 5b, R12): 1 − höchste Summe aus Gewinn, HV, BU und NL über Jahre, Kostenblöcke und Positionen mit eigenen
  // Sätzen, die dem Standard-Risikosatz folgen. Nur aus den Standardsätzen gerechnet, sperrte ein höherer Satz je Block oder Jahr
  // die Kalkulation schon an der Obergrenze.
  function restOhneRisiko(P) {
    var PROBE = 0.43219, Q = JSON.parse(JSON.stringify(P)); Q.saetze = Q.saetze || {}; Q.saetze.standard = Q.saetze.standard || {}; Q.saetze.standard.risiko = PROBE;
    var z = P.zeitraum || {}, jahre = [];
    try { jahre = K.zeitachse(z.sop, z.eop, false).jahre; } catch (e) { jahre = []; }
    if (!jahre.length) jahre = [z.sop ? +String(z.sop).slice(0, 4) : 0];
    var eigene = [];
    ['personal', 'overhead', 'capex', 'positionen'].forEach(function (l) { (P[l] || []).forEach(function (x) {
      if (x && x.saetze) eigene.push({ block: l === 'overhead' ? 'personal' : l === 'capex' ? 'capex' : l === 'personal' ? (x.herkunft === 'fremd' ? 'fremdpersonal' : 'personal') : x.block, saetze: x.saetze });
    }); });
    var hoechst = 0;
    function nimm(s) { if (Math.abs(s.risiko - PROBE) < 1e-12) hoechst = Math.max(hoechst, s.gewinn + s.hv + s.bu + s.nl); }
    jahre.forEach(function (j) {
      nimm(K.saetze(Q, 'standard', j));
      K.BLOECKE.forEach(function (b) { nimm(K.saetze(Q, b, j)); });
      eigene.forEach(function (x) { nimm(K.saetze(Q, x.block, j, x.saetze)); });
    });
    return 1 - hoechst;
  }
  function risikosatzVorschlag(P, mc) {
    var rp = mc && mc.risikopruefung;
    if (!rp || typeof rp.puffer !== 'number') return { satz: null, grund: 'Keine Simulation mit nötigem Risikobetrag' };
    var ziel = rp.puffer, j0 = null;
    function mit(r) {
      var Q = JSON.parse(JSON.stringify(P)); Q.saetze = Q.saetze || {}; Q.saetze.standard = Q.saetze.standard || {}; Q.saetze.standard.risiko = r;
      var R = K.rechne(Q); if (R.gesperrt) return null;
      j0 = R.jahre[0];
      return { betrag: R.ueberleitung.risiko, lzu: R.laufzeitumsatz.angebot };
    }
    var a = mit(0), rest = restOhneRisiko(P);
    var hi = Math.max(0, Math.min(0.5, rest - 0.05)), b = a ? mit(hi) : null;
    var bisher = K.saetze(P, 'standard', j0 || ((P.zeitraum || {}).sop ? +String(P.zeitraum.sop).slice(0, 4) : 0)).risiko;
    if (!a || !b) return { satz: null, bisher: bisher, grund: 'Kalkulation gesperrt' };
    if (b.betrag - a.betrag < 1) return { satz: null, bisher: bisher, grund: 'Kein Kostenblock folgt dem Standard-Risikosatz', folgen: false };
    if (ziel <= a.betrag + 0.5) return { satz: 0, bisher: bisher, betrag: a.betrag, ziel: ziel, satzLaufzeit: a.lzu ? a.betrag / a.lzu : null, erreichbar: true, folgen: true,
      grund: 'Die eigenen Risikosätze einzelner Kostenblöcke decken den Betrag schon' };
    if (b.betrag < ziel) return { satz: hi, bisher: bisher, betrag: b.betrag, ziel: ziel, satzLaufzeit: b.lzu ? b.betrag / b.lzu : null, erreichbar: false, folgen: true,
      grund: 'Auch ' + (hi * 100).toFixed(0) + ' % decken den nötigen Betrag nicht' };
    var lo = 0, ob = hi;
    for (var i = 0; i < 40 && ob - lo > 1e-7; i++) { var m = (lo + ob) / 2, x = mit(m); if (x && x.betrag >= ziel) ob = m; else lo = m; }
    var satz = Math.ceil(ob * 1e4 - 1e-6) / 1e4, e = mit(satz);
    return { satz: satz, bisher: bisher, betrag: e.betrag, ziel: ziel, satzLaufzeit: e.lzu ? e.betrag / e.lzu : null, erreichbar: true, folgen: true, grund: '' };
  }

  // Vorschlag bis zur Konvergenz: Simulation beim Satz, Vorschlag daraus, Satz setzen, erneut simulieren, bis der Vorschlag den Satz
  // bestätigt (nicht höher und höchstens 0,01 % darunter, damit der Betrag gedeckt ist), höchstens o.runden (5) Runden. Höherer Satz → höhere Preise → im festen Angebot etwas größere Streuung;
  // im Referenzfall A: 1,00 % → 3,19 % → 3,30 % → 3,31 %.
  //   → { satz, bisher, konvergiert, runden: [{ satz, puffer, vorschlag }], mc (Simulation beim Satz), vorschlag, grund }
  function kalibriereRisikosatz(P, o) {
    o = o || {};
    var Q = JSON.parse(JSON.stringify(P)), runden = [], maxR = Math.max(1, Math.min(8, o.runden || 5)), bisher = null;
    function setze(r) { Q.saetze = Q.saetze || {}; Q.saetze.standard = Q.saetze.standard || {}; Q.saetze.standard.risiko = r; }
    for (var i = 0; i < maxR; i++) {
      var mc = simuliere(Q, null, o);
      if (mc.gesperrt || !mc.gueltig) return { satz: null, bisher: bisher, konvergiert: false, runden: runden, grund: (mc.fehler || []).join('; ') || 'Simulation ohne gültige Läufe' };
      var v = risikosatzVorschlag(Q, mc), akt = v.bisher;
      if (i === 0) bisher = akt;
      runden.push({ satz: akt, puffer: mc.risikopruefung.puffer, vorschlag: v.satz });
      if (v.satz === null) return { satz: null, bisher: bisher, konvergiert: false, runden: runden, grund: v.grund };
      if ((v.satz <= akt + 1e-9 && v.satz >= akt - 1e-4 - 1e-9) || v.erreichbar === false) return { satz: v.erreichbar === false ? v.satz : akt, bisher: bisher, konvergiert: v.erreichbar !== false, runden: runden, mc: mc, vorschlag: v, grund: v.grund };
      setze(v.satz);
    }
    return { satz: v.satz, bisher: bisher, konvergiert: false, runden: runden, vorschlag: v, grund: 'Nach ' + maxR + ' Runden nicht konvergiert' };
  }

  var API = { mittlererPreis: mittlererPreis, risikosatzVorschlag: risikosatzVorschlag, kalibriereRisikosatz: kalibriereRisikosatz, parameterVorschlag: RS.parameterVorschlag, simuliere: simuliere, wende: RS.wende, rng: rng, lhs: lhs, ausU: ausU, betaVerteilung: betaVerteilung, betaQuantil: betaQuantil,
    quantil: quantil, statistik: statistik, spearman: spearman, korreliere: korreliere, normVerteilung: normVerteilung, normQuantil: normQuantil,
    KORRELATION_VORSCHLAG: KORRELATION_VORSCHLAG };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PZKALKMC = API;
})(typeof window !== 'undefined' ? window : this);
