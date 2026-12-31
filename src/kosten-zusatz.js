/* Zusätze zur Kostenrechnung (ENTSCHEIDUNGEN Nr. 80 bis 85). Reine Funktionen; Browser: window.PZKALKKZ (lädt vor dem Kern), Node: require.
 * Ohne die zugehörigen Angaben rechnet jede Funktion wie zuvor.
 *
 *   abrechnung(h, A, Z, monate)   abrechenbare Stunden des Fremdpersonals aus h geplanten Einsatzstunden und der Vereinbarung A (Nr. 81)
 *   minderung(P, ach, gew)        Wirkung der Maßnahmen je Funktion und Jahr (Nr. 83)
 *   massnahmenKosten(P, ach)      Einmalkosten der Maßnahmen als Kostenposition
 *   beitraege(L)                  Beitragssätze aus dem Regelwerk der Sozialversicherung (Nr. 85)
 *   svGehalt(L, gehalt, j)        Arbeitgeberbeitrag auf ein Jahresgehalt mit Beitragsbemessungsgrenzen
 *   wirksam(P, jahre)             Projektakte mit aufgelösten Indizes und Beitragssätzen (Nr. 84, 85); ohne beides P selbst
 */
(function (root) {
  'use strict';
  var KOSTENARTEN_INDEX = ['lohn', 'overhead', 'fremdpersonal', 'opex', 'miete', 'fremd', 'sopro'];
  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : (d || 0); }
  function zahl(v) { return typeof v === 'number' && isFinite(v); }
  function gesetzt(v) { return v !== undefined && v !== null && v !== ''; }
  function jw(v, j, d) { return zahl(v) ? v : v && typeof v === 'object' && zahl(v[j]) ? v[j] : d; }

  // ───────────── Fremdpersonal: abrechenbare Stunden ─────────────
  var ZUSCHLAGSARTEN = ['nacht', 'samstag', 'sonntag', 'feiertag'];
  function regelAktiv(A) { return !!A && (['einsatzdauer', 'mindestdauer', 'pause', 'rundung', 'mindestJahr'].some(function (f) { return num(A[f]) > 0; }) || zuschlagAktiv(A)); }
  function zuschlagAktiv(A) { return ZUSCHLAGSARTEN.some(function (f) { return num(((A || {}).zuschlaege || {})[f]) > 0; }); }
  function brauchtDauer(A) { return num(A.mindestdauer) > 0 || num(A.pause) > 0 || num(A.rundung) > 0; }
  // Abgerechnete Stunden eines Einsatzes: Dauer und vergütete Pause, auf angefangene Einheiten aufgerundet, mindestens die Mindestbuchung
  function jeEinsatz(A) {
    var d = num(A.einsatzdauer) + num(A.pause), r = num(A.rundung);
    return Math.max(num(A.mindestdauer), r > 0 ? Math.ceil(d / r - 1e-9) * r : d);
  }
  // Treffen mehrere Zuschläge zusammen, gilt der höhere
  function zuschlagSatz(A, Z) {
    var s = A.zuschlaege || {}, h = 0, k = 0;
    Object.keys(Z || {}).forEach(function (a) {
      var tag = a.replace(/Nacht$/, ''), satz = Math.max(num(s[tag]), /Nacht$/.test(a) ? num(s.nacht) : 0);
      h += num(Z[a]); k += num(Z[a]) * satz;
    });
    return h > 0 ? k / h : 0;
  }
  function abrechnung(h, A, Z, monate) {
    if (!regelAktiv(A)) return null;
    var dauer = num(A.einsatzdauer), je = dauer > 0 ? jeEinsatz(A) : 0, stunden = dauer > 0 ? h * je / dauer : h, mind = num(A.mindestJahr) * monate / 12;
    return { einsaetze: dauer > 0 ? h / dauer : null, jeEinsatz: je || null, einsatz: stunden, auffuellung: Math.max(0, mind - stunden), stunden: Math.max(stunden, mind), mindest: mind, zuschlagSatz: zuschlagSatz(A, Z), ohneZeitarten: zuschlagAktiv(A) && !Z };
  }
  function pruefeAbrechnung(f, fehler) {
    var A = f.abrechnung, n = 'Fremdpersonal ' + (f.name || f.id); if (!A) return;
    if (brauchtDauer(A) && !(num(A.einsatzdauer) > 0)) fehler.push(n + ': Mindestbuchung, Pause und Rundung brauchen die geplante Dauer eines Einsatzes');
  }

  // ───────────── Maßnahmen ─────────────
  function monatIndex(d) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? +m[1] * 12 + (+m[2]) - 1 + (+m[3] - 1) / 31 : null; }
  function wirkt(m) { return !!m && gesetzt(m.ziel) && num(m.wirkung) > 0 && !m.imPzt; }
  // Kosten sinken nur in ganzen Stufen: eigenes Personal je ganzer Stelle, Fremdpersonal je Stunde. Mehrere Maßnahmen an derselben Funktion
  // zählen zusammen; was unter der nächsten Stufe bleibt, wird gezeigt, aber nicht angesetzt.
  function stufeVon(P, id) {
    var f = (P.personal || []).filter(function (x) { return x.id === id; })[0] || {}, L = (P.massnahmen || []).filter(function (m) { return m && m.ziel === id && zahl(m.stufe); });
    return L.length ? Math.max.apply(null, L.map(function (m) { return m.stufe; })) : f.herkunft === 'fremd' ? 0 : 1;
  }
  function istFremd(P, id) { return (P.personal || []).some(function (x) { return x.id === id && x.herkunft === 'fremd'; }); }
  function angesetzt(summe, stufe) { return stufe > 0 ? Math.floor(summe / stufe + 1e-9) * stufe : summe; }
  function minderungImJahr(L, stufe, j, gewichte) {
    var g = 0, voll = 0, ist = 0;
    gewichte.forEach(function (w, m) {
      if (!(w > 0)) return;
      var s = L.reduce(function (a, x) { var b = monatIndex(x.beginn); return a + (b === null || b <= j * 12 + m + 1e-9 ? num(x.wirkung) : 0); }, 0);
      g += w; voll += w * s; ist += w * angesetzt(s, stufe);
    });
    return g > 0 ? { rechnerisch: voll / g, angesetzt: ist / g } : { rechnerisch: 0, angesetzt: 0 };
  }
  function minderung(P, ach, gewichte) {
    var je = {};
    (P.massnahmen || []).filter(wirkt).forEach(function (m) { (je[m.ziel] = je[m.ziel] || []).push(m); });
    Object.keys(je).forEach(function (id) {
      var L = je[id], stufe = stufeVon(P, id), o = {};
      ach.jahre.forEach(function (j) {
        var r = o[j] = minderungImJahr(L, stufe, j, gewichte[j]), a = istFremd(P, id) ? num(ach.monate[j]) / 12 : 1;   // Stunden je Jahr: im Teiljahr anteilig
        r.rechnerisch *= a; r.angesetzt *= a;
      });
      je[id] = o;
    });
    return je;
  }
  function startJahr(m, jahre) { var b = monatIndex(m.beginn), j = b === null ? jahre[0] : Math.floor(b / 12 + 1e-9); return Math.min(jahre[jahre.length - 1], Math.max(jahre[0], j)); }
  function massnahmenKosten(P, ach) {
    var L = (P.massnahmen || []).filter(function (m) { return m && num(m.einmalkosten) > 0; }), k = {};
    if (!L.length) return [];
    ach.jahre.forEach(function (j) { k[j] = 0; });
    L.forEach(function (m) { k[startJahr(m, ach.jahre)] += m.einmalkosten; });
    return [{ id: 'massnahmen', name: 'Einmalkosten der Maßnahmen', typ: 'implementierung', block: 'implementierung', auto: true, saetze: null, kosten: k }];
  }
  function pruefeMassnahmen(P, fehler) {
    var ids = {}, ziel = {};
    (P.personal || []).forEach(function (f) { if (f) ziel[f.id] = 1; });
    (P.massnahmen || []).forEach(function (m, i) {
      if (!m) return;
      var n = 'Maßnahme ' + (m.name || m.id || i + 1);
      if (!m.id || ids[m.id]) fehler.push(n + ': Kennung fehlt oder ist doppelt');
      ids[m.id] = 1;
      if (gesetzt(m.ziel) && !ziel[m.ziel]) fehler.push(n + ': wirkt auf unbekannte Funktion ' + m.ziel);
      ['wirkung', 'einmalkosten', 'stufe', 'ausgangswert'].forEach(function (f) { if (gesetzt(m[f]) && !(zahl(m[f]) && m[f] >= 0)) fehler.push(n + ': ' + f + ' ist keine gültige Zahl ab 0'); });
    });
  }

  // ───────────── Sozialversicherung ─────────────
  function bestandteile(L) { return (((L || {}).beitraege || {}).bestandteile || []).filter(function (b) { return b && num(b.satz) > 0; }); }
  function beitraege(L) {
    var B = bestandteile(L); if (!B.length) return null;
    var s = 0, frei = 0;
    B.forEach(function (b) { s += b.satz; if (b.aufSteuerfrei) frei += b.satz; });
    return { sv: s, uv: frei };
  }
  function svGehalt(L, gehalt, j) {
    var B = bestandteile(L);
    if (!B.length) return gehalt * num((L || {}).svAG);
    return B.reduce(function (s, b) { var g = jw(b.grenzeJahr, j, null); return s + b.satz * (g === null ? gehalt : Math.min(gehalt, g)); }, 0);
  }

  // ───────────── Indizes ─────────────
  // Fehlende Jahre gelten wie das Jahr davor; vor dem ersten Eintrag gilt der erste
  function reihe(x, jahre) {
    if (zahl(x.werte)) return x.werte;
    var W = x.werte || {}, da = Object.keys(W).filter(function (j) { return zahl(W[j]); }).sort(), o = {}, letzter = da.length ? W[da[0]] : 0;
    jahre.forEach(function (j) { da.forEach(function (d) { if (+d <= +j) letzter = W[d]; }); o[j] = letzter; });
    return o;
  }
  function indexFuer(P, jahre) {
    var L = P.indizes || [];
    return function (id) { var x = L.filter(function (y) { return y && y.id === id; })[0]; return x ? reihe(x, jahre) : null; };
  }
  function lohnIndex(L, werte) {
    var st = {};
    Object.keys(L.tarif || {}).forEach(function (lg) { st[lg] = werte; });
    L.steigerung = Object.assign(st, L.steigerung || {});   // eigene Steigerung einer Lohngruppe geht vor
  }
  function indizesAnwenden(P, Q, jahre) {
    var Z = P.indexZuordnung || {}, holeIndex = indexFuer(P, jahre), lohn = holeIndex(Z.lohn), oh = holeIndex(Z.overhead), fp = holeIndex(Z.fremdpersonal);
    if (lohn !== null) lohnIndex(Q.lohn, lohn);
    if (oh !== null) Q.lohn.steigerungOverhead = oh;
    if (fp !== null) Q.personal = (P.personal || []).map(function (f) { return f && f.herkunft === 'fremd' && !gesetzt(f.steigerung) && !(f.stundensatz && typeof f.stundensatz === 'object') ? Object.assign({}, f, { steigerung: fp }) : f; });
    Q.positionen = (P.positionen || []).map(function (p) {
      var w = p && holeIndex(p.index || Z[p.block]);
      return w === null || !p ? p : Object.assign({}, p, { inflation: true, steigerung: w });
    });
  }
  function hatIndex(P) { return (P.indizes || []).length > 0 && (Object.keys(P.indexZuordnung || {}).length > 0 || (P.positionen || []).some(function (p) { return p && p.index; })); }
  function wirksam(P, jahre) {
    var B = beitraege(P.lohn), I = hatIndex(P);
    if (!B && !I) return P;
    var Q = Object.assign({}, P, { lohn: Object.assign({}, P.lohn) });
    if (B) { Q.lohn.svAG = B.sv; Q.lohn.uvAG = B.uv; }
    if (I) indizesAnwenden(P, Q, jahre);
    return Q;
  }
  function pruefeIndizes(P, fehler) {
    var ids = {}, Z = P.indexZuordnung || {};
    (P.indizes || []).forEach(function (x, i) {
      if (!x) return;
      if (!x.id || ids[x.id]) fehler.push('Index ' + (x.name || i + 1) + ': Kennung fehlt oder ist doppelt');
      ids[x.id] = 1;
    });
    Object.keys(Z).forEach(function (k) {
      if (KOSTENARTEN_INDEX.indexOf(k) < 0) fehler.push('Index: Kostenart „' + k + '“ unbekannt');
      if (gesetzt(Z[k]) && !ids[Z[k]]) fehler.push('Index für ' + k + ': ' + Z[k] + ' ist nicht angelegt');
    });
    (P.positionen || []).forEach(function (p) { if (p && p.index && !ids[p.index]) fehler.push('Position ' + (p.name || p.id) + ': Index ' + p.index + ' ist nicht angelegt'); });
  }
  function pruefe(P, fehler) {
    (P.personal || []).forEach(function (f) { if (f && f.herkunft === 'fremd') pruefeAbrechnung(f, fehler); });
    pruefeMassnahmen(P, fehler); pruefeIndizes(P, fehler);
  }

  var API = { ZUSCHLAGSARTEN: ZUSCHLAGSARTEN, KOSTENARTEN_INDEX: KOSTENARTEN_INDEX, abrechnung: abrechnung, minderung: minderung, wirkt: wirkt, stufeVon: stufeVon, massnahmenKosten: massnahmenKosten, startJahr: startJahr,
    beitraege: beitraege, svGehalt: svGehalt, reihe: reihe, wirksam: wirksam, pruefe: pruefe };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PZKALKKZ = API;
})(typeof window !== 'undefined' ? window : this);
