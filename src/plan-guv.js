/* Plan-GuV je Jahr und Laufzeit, Lohnkostenmonitor und Preisdeckung einmaliger Kosten (ENTSCHEIDUNGEN Nr. 71, 74, 75).
 * Reine Funktionen auf dem Ergebnis R von rechne(P); gerechnet wird nur im Kern, hier wird gegliedert und kontrolliert.
 * Browser: window.PZKALKGUV, Node: require.
 *
 *   guv(P, R)              { zeilen: [{ id, text, art, je, summe }], kontrollen: [{ text, ok, abweichung }], ueberleitung: [{ text, je, summe }] }
 *                          Umsatz − Kosten nach Kostenart − NL-Umlage = Gross Profit, − HV und BU = EBITA. Zinsen und Risikozuschlag nachrichtlich.
 *   lohnkosten(P, R, id)   Kette vom Tariflohn bis zum Verkaufssatz je Jahr in € (Summen des Kerns) mit Bezugsgrößen Stunden, FTE und Monate
 *   lohnSicht(L, o)        dieselbe Kette je Jahr oder als Laufzeitmittel ('lz') in stunde | monat | jahr | anteil
 *   deckung(P, R, o)       in die laufenden Preise umgelegte einmalige Kosten und ihre Unterdeckung bei Mindermengen
 */
(function (root) {
  'use strict';
  var KZ = root.PZKALKKZ || (typeof require !== 'undefined' ? require('./kosten-zusatz.js') : null);
  function num(v) { return typeof v === 'number' && isFinite(v) ? v : 0; }
  function summe(je, jahre) { return jahre.reduce(function (s, j) { return s + num(je[j]); }, 0); }
  function reihe(jahre, f) { var o = {}; jahre.forEach(function (j) { o[j] = f(j); }); return o; }

  // Kostenarten der Plan-GuV in der Reihenfolge des Entwurfs (K15-E02)
  var ARTEN = [
    ['personal', 'Eigenes Personal'], ['overhead', 'Indirekte Personalkosten'], ['fremdpersonal', 'Fremdpersonal'], ['material', 'Material, Energie, Fremdleistung'],
    ['miete', 'Miete und Leasing'], ['invest', 'Investitionen (Abschreibung, Wartung)'], ['einmalig', 'Einmalige Projektkosten']
  ];
  function artVon(P, x) {
    if (x.typ === 'overhead') return 'overhead';
    if (x.typ === 'personal' || x.typ === 'fremdpersonal') return x.typ;
    if (x.typ === 'implementierung') return 'einmalig';
    if (x.typ === 'capex' || x.typ === 'kapitalbindung') return 'invest';
    if (x.typ !== 'position') return null;
    if (x.bezug === 'einmalig') return 'einmalig';
    var q = (P.positionen || []).filter(function (p) { return p.id === x.id; })[0] || {};
    return x.block === 'miete' || (x.block === 'opex' && q.art === 'leasing') ? 'miete' : 'material';
  }
  function kostenpositionen(R) { return [].concat(R.personal, R.overhead, R.capex, R.positionen, R.implementierung, R.kapitalbindung || [], R.massnahmen || []); }

  function kostenNachArt(P, R) {
    var je = {}, zugeordnet = {}, ohne = [], doppelt = [];
    ARTEN.forEach(function (a) { je[a[0]] = reihe(R.jahre, function () { return 0; }); });
    kostenpositionen(R).forEach(function (x) {
      var a = artVon(P, x);
      if (!a) { ohne.push(x.name || x.id); return; }
      if (zugeordnet[x.id]) doppelt.push(x.name || x.id);
      zugeordnet[x.id] = a;
      R.jahre.forEach(function (j) { je[a][j] += num(x.kosten[j]) - (x.zinsen ? num(x.zinsen[j]) : 0); });
    });
    return { je: je, ohne: ohne, doppelt: doppelt };
  }
  function umsatzTeile(R) {
    var lauf = reihe(R.jahre, function () { return 0; }), ein = reihe(R.jahre, function () { return 0; });
    R.kostentraeger.forEach(function (p) {
      if (!p.imLaufzeitumsatz) return;
      R.jahre.forEach(function (j) { (p.art === 'einmal' ? ein : lauf)[j] += num(p.preise[j]) * num(p.mengen[j]); });
    });
    return { laufend: lauf, einmal: ein };
  }

  function guv(P, R) {
    var js = R.jahre, M = R.ueberleitung.margeJahr, K = kostenNachArt(P, R), U = umsatzTeile(R), Z = [];
    function zeile(id, text, art, je) { var z = { id: id, text: text, art: art, je: je, summe: summe(je, js) }; Z.push(z); return z; }
    var ausMarge = function (f, vz) { return reihe(js, function (j) { return vz * num(M[j][f]); }); };
    if (summe(U.einmal, js)) { zeile('laufend', 'Laufende Preise', 'teil', U.laufend); zeile('einmal', 'Einmalpreise', 'teil', U.einmal); }
    var um = zeile('umsatz', 'Angebotsumsatz', 'summe', reihe(js, function (j) { return U.laufend[j] + U.einmal[j]; }));
    ARTEN.forEach(function (a) { var je = reihe(js, function (j) { return -K.je[a[0]][j]; }); if (js.some(function (j) { return je[j]; })) zeile(a[0], a[1], 'kosten', je); });
    if (R.ueberleitung.optionen) zeile('optionen', 'Kosten der Optionen (nicht im Angebot)', 'kosten', reihe(js, function (j) { var o = R.ueberleitung.optionen.jeJahr[j]; return o.kosten - o.zinsen; }));
    zeile('nl', 'Umlage Niederlassung', 'kosten', ausMarge('nl', -1));
    var posten = Z.filter(function (z) { return z.art === 'kosten'; });
    var gp = zeile('gp', 'Gross Profit', 'summe', reihe(js, function (j) { return um.je[j] + posten.reduce(function (s, z) { return s + z.je[j]; }, 0); }));
    zeile('hv', 'Umlage Hauptverwaltung', 'kosten', ausMarge('hv', -1)); zeile('bu', 'Umlage Business Unit', 'kosten', ausMarge('bu', -1));
    var e = zeile('ebita', 'EBITA', 'summe', reihe(js, function (j) { return gp.je[j] - num(M[j].hv) - num(M[j].bu); }));
    zeile('zinsen', 'Kalkulatorische Zinsen', 'info', ausMarge('zinsen', 1)); zeile('risiko', 'Risikozuschlag im Preis', 'info', ausMarge('risiko', 1));
    return { jahre: js, zeilen: Z, ueberleitung: ueberleitung(R, e), kontrollen: kontrollen(R, K, { umsatz: um, gp: gp, ebita: e }) };
  }
  // Vom kalkulatorischen Gewinn zum EBITA: Risiko, Verhandlung und Zinsen stehen im Preis, sind aber kein Aufwand; dazu Preise neben der Kalkulation
  function ueberleitung(R, ebita) {
    var js = R.jahre, M = R.ueberleitung.margeJahr, G = R.gv;
    var L = [['Kalkulierter Gewinn', function (j) { return num(G[j].gewinn); }], ['Risikozuschlag (kein Aufwand)', function (j) { return num(G[j].risiko); }], ['Verhandlungsaufschlag', function (j) { return num(G[j].verhandlung); }],
      ['Kalkulatorische Zinsen (kein Aufwand)', function (j) { return num(M[j].zinsen); }], ['Preise und Abrechnung neben der Kalkulation', function (j) { return num(M[j].umsatz) - num(G[j].umsatzPreise); }],
      ['Umlagen auf den Angebotsumsatz statt auf den kalkulierten', function (j) { return num(G[j].umlagen) - num(M[j].umlagen); }]]
      .concat(R.ueberleitung.optionen ? [['Kosten der Optionen (nicht im Angebot)', function (j) { return R.ueberleitung.optionen.jeJahr[j].kosten; }]] : [])
      .map(function (z) { var je = reihe(js, z[1]); return { text: z[0], je: je, summe: summe(je, js) }; });
    L.push({ text: 'EBITA', je: ebita.je, summe: ebita.summe, art: 'summe' });
    return L;
  }
  function kontrollen(R, K, z) {
    var js = R.jahre, U = R.ueberleitung, M = U.margeJahr;
    function k(text, abw, zusatz) { return { text: text + (zusatz ? ': ' + zusatz : ''), abweichung: abw, ok: Math.abs(abw) < 0.01 && !zusatz }; }
    var kosten = 0; Object.keys(K.je).forEach(function (a) { kosten += summe(K.je[a], js); });
    var groesste = function (f, je) { return js.reduce(function (m, j) { var d = je[j] - num(M[j][f]); return Math.abs(d) > Math.abs(m) ? d : m; }, 0); };
    return [
      k('Jede Kostenposition genau einmal', kosten - (U.optionen ? U.optionen.selbstkosten : 0) - U.selbstkosten, K.ohne.concat(K.doppelt).join(', ')),
      k('Jahre ergeben die Laufzeit', Math.abs(z.umsatz.summe - U.laufzeitumsatz) + Math.abs(z.ebita.summe - U.ebita) + Math.abs(z.gp.summe - U.grossProfit)),
      k('Gross Profit = EBITA + HV + BU', Math.abs(groesste('grossProfit', z.gp.je)) + Math.abs(groesste('ebita', z.ebita.je))),
      k('Überleitung vom Gewinn zum EBITA', ueberleitung(R, z.ebita).slice(0, -1).reduce(function (s, x) { return s + x.summe; }, 0) - z.ebita.summe)
    ];
  }

  // ───────────── Lohnkostenmonitor ─────────────
  // Jede Stufe als Jahressumme in €, damit Jahre und Laufzeitmittel ohne Rundung aus dem Kern folgen
  function eigeneStufen(P, x, j) {
    var L = P.lohn || {}, z = x.jahre[j], f = (P.personal || []).filter(function (p) { return p.id === x.id; })[0] || {}, std = z.agLohnStunde ? z.kosten / (z.agLohnStunde * (1 + num(z.pausenQuote))) : 0;
    var h = std * (1 + num(z.pausenQuote)), T = (L.tarif || {})[f.lg], anteilZulage = num(f.zulage) ? num(f.zulage) / (num(f.zulage) + tarifStart(T)) : 0;
    // Die Zulage steigt mit dem Tarif; steht ein Tarif je Jahr im Vertrag, bleibt die Zulage der Rest zum Grundlohn
    var zul = z.grundlohn * anteilZulage, sv = z.produktivlohn * num(L.svAG) - num(z.svErsparnis);
    return { stunden: std, fte: z.fteBrutto, stufen: { tarif: (z.grundlohn - zul) * h, zulage: zul * h, schicht: z.schichtzuschlag * h, praemien: z.praemien * h, abwesenheit: z.sozialloehne * h, sv: sv * h, neben: z.grundlohn * num(L.lohnnebengemeinkosten) * h } };
  }
  function tarifStart(T) { if (typeof T === 'number') return T; var k = Object.keys(T || {}).sort(); return k.length ? num(T[k[0]]) : 0; }
  function fremdStufen(x, j) {
    var z = x.jahre[j];
    var satz = z.stundensatz * (z.abrechnung ? z.abrechnung.stunden : z.stunden);   // abgerechnete Stunden (Nr. 81), Zuschläge als Rest
    return { stunden: z.stunden, fte: null, stufen: { satz: satz, zuschlag: z.kosten - satz } };
  }
  var LOHN = [['tarif', 'Tariflohn'], ['zulage', 'Zulage'], ['schicht', 'Schichtzuschlag'], ['praemien', 'Prämien'], ['abwesenheit', 'Bezahlte Abwesenheit'], ['sv', 'Sozialversicherung Arbeitgeber'], ['neben', 'Lohnnebengemeinkosten'],
    ['satz', 'Stundensatz Dienstleister'], ['zuschlag', 'Zuschlag Dienstleister'], ['spitze', 'Saisonspitze'], ['selbstkosten', 'Selbstkosten', 1], ['nl', 'Umlage Niederlassung'], ['bu', 'Umlage Business Unit'], ['hv', 'Umlage Hauptverwaltung'],
    ['risiko', 'Risiko'], ['gewinn', 'Gewinn'], ['walkaway', 'Verkaufssatz ohne Verhandlung', 1], ['verhandlung', 'Verhandlung'], ['verkauf', 'Verkaufssatz', 1]];
  function lohnkosten(P, R, id) {
    var x = R.personal.filter(function (p) { return p.id === id; })[0]; if (!x) return null;
    P = KZ.wirksam(P, R.jahre);
    var je = {};
    R.jahre.forEach(function (j) {
      var d = x.typ === 'fremdpersonal' ? fremdStufen(x, j) : eigeneStufen(P, x, j), s = d.stufen, pr = x.preis[j], bis = Object.keys(s).reduce(function (a, k) { return a + s[k]; }, 0);
      s.spitze = x.kosten[j] - bis; if (Math.abs(s.spitze) < 0.005) s.spitze = 0;
      s.selbstkosten = x.kosten[j];
      ['nl', 'bu', 'hv', 'risiko', 'gewinn', 'verhandlung'].forEach(function (f) { s[f] = pr[f]; });
      s.walkaway = pr.umsatzOhneV; s.verkauf = pr.umsatzMitV;
      je[j] = { stunden: d.stunden, fte: d.fte, monate: R.monate[j], stufen: s };
    });
    return { id: id, name: x.name, typ: x.typ, jahre: R.jahre, je: je };
  }
  // jahr = Jahr oder 'lz'; einheit 'stunde' je Einsatzstunde, 'monat' und 'jahr' je FTE (Fremdpersonal: Summe der Funktion), 'anteil' vom Verkaufssatz
  function lohnSicht(L, o) {
    var js = o.jahr === 'lz' ? L.jahre : [o.jahr], h = 0, fm = 0, m = 0, s = {};
    js.forEach(function (j) { var d = L.je[j]; h += num(d.stunden); m += num(d.monate); fm += num(d.fte) * num(d.monate); Object.keys(d.stufen).forEach(function (k) { s[k] = num(s[k]) + num(d.stufen[k]); }); });
    var kopf = L.typ === 'fremdpersonal' ? m : fm, teiler = { stunde: h, monat: kopf, jahr: kopf / 12, anteil: s.verkauf }[o.einheit || 'stunde'];
    return { stunden: h, fte: m ? fm / m : 0, zeilen: LOHN.filter(function (z) { return s[z[0]] !== undefined && (z[2] || Math.abs(s[z[0]]) > 0.005); })
      .map(function (z) { return { id: z[0], text: z[1], summe: !!z[2], euro: s[z[0]], wert: teiler ? s[z[0]] / teiler : null, anteil: s.verkauf ? s[z[0]] / s.verkauf : null }; }) };
  }

  // ───────────── Preisdeckung einmaliger Kosten ─────────────
  var EINMALIG = { implementierung: 1, abschluss: 1 };
  function deckung(P, R, o) {
    var je = {}, betrag = 0, mind = false;
    R.cbd.zeilen.forEach(function (z) {
      var p = EINMALIG[z.position] && R.kostentraeger.filter(function (q) { return q.id === z.kostentraeger; })[0];
      if (!p || p.auto || p.art === 'einmal') return;
      var e = je[p.id] = je[p.id] || { id: p.id, name: p.name, betrag: 0, menge: p.menge, mindest: p.mindestmengen ? summe(p.mindestmengen, R.jahre) : null };
      e.betrag += z.selbstkosten; betrag += z.selbstkosten;
    });
    var L = Object.keys(je).map(function (k) { return je[k]; });
    function fehlt(f) { return L.reduce(function (s, e) { var q = f(e); return s + e.betrag * Math.max(0, 1 - q); }, 0); }
    L.forEach(function (e) { e.jeEinheit = e.menge ? e.betrag / e.menge : null; if (e.mindest !== null) mind = true; });
    return { betrag: betrag, posten: L, stufen: ((o || {}).stufen || [0.9, 0.8, 0.7]).map(function (q) { return { menge: q, unterdeckung: fehlt(function () { return q; }) }; }),
      mindestmenge: mind ? fehlt(function (e) { return e.mindest === null || !e.menge ? 1 : e.mindest / e.menge; }) : null };
  }

  // ───── Deckung je Preisbaustein (Nr. 103) ─────
  // Drei Preismarken je Einheit (variable Kosten, volle Kosten, Walkaway) und der Betrag, der bei weniger Menge aller Preisbausteine fehlt:
  // Kosten bei dieser Menge − Kosten im Plan × abgerechneter Anteil. Eine Mindestmenge zählt als abgerechnet.
  // rechne(faktoren): Rechnung mit Mengen je Preisbaustein (K.rechne mit mengen)
  function deckungBausteine(P, R, rechne, o) {
    var stufen = (o || {}).stufen || [0.9, 0.8, 0.7], je = R.kostentraeger.filter(function (p) { return !p.auto && p.imLaufzeitumsatz && p.art !== 'einmal' && p.menge > 0; }).map(function (p) { return deckungZeile(P, p); });
    var mitMenge = je.filter(function (z) { return z.nachMenge; });
    stufen.forEach(function (q) {
      var f = {}; mitMenge.forEach(function (z) { f[z.id] = q; });
      var x = mitMenge.length ? rechne(f) : null; if (!x || x.gesperrt || !x.szenario) return;
      mitMenge.forEach(function (z) { z.fehlt[q] = Math.max(0, x.szenario.kostentraeger[z.id].selbstkosten - z.kosten * abgerechnet(z.p, q, R.jahre)); });
    });
    je.forEach(function (z) { delete z.p; });
    return { zeilen: je, stufen: stufen.map(function (q) { return { menge: q, fehlt: je.reduce(function (s, z) { return s + (z.fehlt[q] || 0); }, 0) }; }) };
  }
  function deckungZeile(P, p) {
    var s = p.selbstkosten, art = ((P.preise || []).filter(function (x) { return x.id === p.id; })[0] || {}).art || 'stueck';
    return { p: p, id: p.id, name: p.name, einheit: p.einheit, kosten: s.gesamt, fix: s.fix, fixAnteil: s.gesamt > 0 ? s.fix / s.gesamt : 0, variabel: s.variabelJeEinheit, voll: s.jeEinheit, walkaway: p.preisWalkaway, preis: p.preis,
      beitrag: typeof p.preis === 'number' ? p.preis - s.variabelJeEinheit : null, gesichert: !!p.mindestmengen || !!p.staffel || !!(p.baender && p.baender.length), nachMenge: art === 'stueck' || art === 'stunde', fehlt: {} };
  }
  function abgerechnet(p, q, jahre) {
    if (!p.mindestmengen) return q;
    var m = 0, a = 0; jahre.forEach(function (j) { var x = p.mengen[j] || 0; m += x; a += Math.max(q * x, p.mindestmengen[j] || 0); });
    return m > 0 ? a / m : q;
  }

  // ───── Personal und Kosten je Bereich (Nr. 105) ─────
  // Ein Los oder Bereich an der Kostenposition geht vor; sonst teilen die Personenstunden je Bereich aus dem Prozesszeitentool, bei nur
  // einem Bereich ganz. Was keinen Bereich hat, steht unter „ohne Bereich“. FTE = Jahresmittel wie in der Management-Summary.
  function bereichAnteile(x, j) {
    var o = {}, h = (x.bereichStunden || {})[j], s = 0;
    if (x.los) { o[x.los] = 1; return o; }
    if (h) Object.keys(h).forEach(function (b) { s += h[b]; });
    if (s > 0) Object.keys(h).forEach(function (b) { o[b] = h[b] / s; });
    else o[(x.bereiche || []).length === 1 ? x.bereiche[0] : ''] = 1;
    return o;
  }
  function fteJahr(R, x, j) {
    if (x.typ === 'personal' || x.typ === 'overhead') return x.ressource[j] || 0;
    var h = R.kalender[j].prodStunden * R.monate[j] / 12;
    return x.typ === 'fremdpersonal' && h > 0 ? (x.ressource[j] || 0) / h : 0;
  }
  function alleKosten(R) { return [].concat(R.personal, R.overhead, R.capex, R.positionen, R.implementierung); }
  function bereiche(P, R) {
    var ein = {}, B = {}, folge = [];
    ['personal', 'overhead', 'capex', 'positionen'].forEach(function (l) { (P[l] || []).forEach(function (x) { ein[x.id] = x; }); });
    function buche(b, j, f, k) {
      if (!B[b]) { B[b] = { name: b, fte: {}, kosten: {}, summe: 0 }; folge.push(b); }
      B[b].fte[j] = (B[b].fte[j] || 0) + f; B[b].kosten[j] = (B[b].kosten[j] || 0) + k; B[b].summe += k;
    }
    function verteile(r, j) {
      var a = bereichAnteile(ein[r.id] || {}, j), k = r.kosten[j] || 0, f = fteJahr(R, r, j);
      if (k || f) Object.keys(a).forEach(function (b) { buche(b, j, f * a[b], k * a[b]); });
    }
    alleKosten(R).forEach(function (r) { R.jahre.forEach(function (j) { verteile(r, j); }); });
    return folge.sort(function (a, b) { return !a - !b || a.localeCompare(b, 'de', { numeric: true }); }).map(function (b) { return B[b]; });
  }

  // ───── Kennzahlen je Jahr (Nr. 106) ─────
  function kennzahlenJahre(P, R) {
    var L = alleKosten(R), M = R.ueberleitung.margeJahr;
    function kosten(j, f) { return L.reduce(function (s, x) { return s + (f(x) ? x.kosten[j] || 0 : 0); }, 0); }
    function reihe(f) { var o = {}; R.jahre.forEach(function (j) { o[j] = f(j); }); return o; }
    return { fte: reihe(function (j) { return R.personal.concat(R.overhead).reduce(function (s, x) { return s + fteJahr(R, x, j); }, 0); }),
      fremdanteil: reihe(function (j) { var g = kosten(j, function () { return true; }); return g > 0 ? kosten(j, function (x) { return x.typ === 'fremdpersonal' || x.block === 'fremd'; }) / g : null; }),
      aufschlag: reihe(function (j) { return M[j].umsatz - M[j].selbstkosten; }), aufschlagAnteil: reihe(function (j) { return M[j].umsatz ? 1 - M[j].selbstkosten / M[j].umsatz : null; }),
      jeFte: R.kostentraeger.filter(function (p) { return !p.auto && p.menge > 0 && (p.art || 'stueck') === 'stueck'; }).map(function (p) { return { id: p.id, name: p.name, einheit: p.einheit, je: reihe(function (j) { return einheitenJeFte(R, p, j); }) }; }) };
  }
  // Einheiten je FTE und volles Jahr: Menge ÷ (FTE des Preisbausteins × Anteil des Jahres im Vertrag)
  function einheitenJeFte(R, p, j) {
    var f = R.cbd.zeilen.reduce(function (s, z) { return s + (z.kostentraeger === p.id && z.jahr === j ? fteJahr(R, { typ: { FTE: 'personal', Stunden: 'fremdpersonal' }[z.ressourceEinheit] || '', ressource: einJahr(j, z.ressource) }, j) : 0); }, 0);
    var m = (p.mengen || {})[j]; return f > 1e-9 && m > 0 ? m / (f * R.monate[j] / 12) : null;
  }
  function einJahr(j, v) { var o = {}; o[j] = v; return o; }

  var API = { deckungBausteine: deckungBausteine, bereiche: bereiche, kennzahlenJahre: kennzahlenJahre, ARTEN: ARTEN, LOHN: LOHN, guv: guv, lohnkosten: lohnkosten, lohnSicht: lohnSicht, deckung: deckung };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PZKALKGUV = API;
})(typeof window !== 'undefined' ? window : this);
