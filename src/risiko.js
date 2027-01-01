/* Risiko bei festem Angebot (KONZEPT-RECHENKERN.md Abschnitt 8, ENTSCHEIDUNGEN Nr. 6).
 * Reine Funktionen ohne Oberfläche; Browser: window.PZKALKRISIKO (lädt nach window.PZKALK), Node: require.
 *
 * Die Risikoansicht zeigt in dieser Reihenfolge: Kipppunkte, Tornado, Szenarien (Varianten, src/varianten.js) und zuletzt die
 * Monte-Carlo-Simulation (src/monte-carlo.js), die den pauschalen Risikosatz prüft. Alle vier bewerten mit derselben Funktion lauf().
 *
 *   parameterVorschlag(P, o)    Spannen symmetrisch um den Planwert, Quelle 'vorschlag' (o.spanneMenge, o.einzeln)
 *   parameter(P, o)             Vorschlag, ersetzt oder ergänzt durch P.risiko.parameter → { params, fehler, hinweise }
 *   ereignisse(P)               P.risiko.ereignisse geprüft und vervollständigt → { liste, fehler, hinweise }
 *   grundlage(params)           Herkunft der Spannen; ein Urteil zum Risikosatz gibt es nur, wenn alle aus der Nachkalkulation stammen
 *   basis(P)                    Planrechnung und Angebot als Grundlage jedes Laufs
 *   lauf(B, params, werte, an)  ein Lauf mit Parameterwerten und eingetretenen Ereignissen
 *                               → { umsatz, selbstkosten, umlagen, ergebnis, marge, szenario, baender: { jahre, ausserhalb } }
 *   tornado(P, o)               Ergebnis je Parameter an den Enden der Spanne und je Ereignis bei Eintritt, nach Wirkung sortiert
 *   kipppunkte(P, o)            je Parameter der Wert, ab dem die Zielmarge verfehlt wird und ab dem Verlust entsteht;
 *                               kritisch 'unten' oder 'oben' sagt, in welcher Richtung der Parameter schadet (null: ohne Wirkung)
 *   wende(c, m, p, v, B)        Parameterwert auf eine Projektkopie anwenden; Mengen als Faktor je Preisbaustein in m; B: Basis (Kalender des Plans)
 *
 * Bewertung bei festem Angebot: Umsatz = Preise des Angebots × abgerechnete Menge, mit der Vertragsmechanik
 *   - Gleitklausel und Kundenformel: Preis × Index bei der simulierten Lohnsteigerung und Inflation ÷ Index des Plans.
 *   - Mengenbänder: Liegt die Jahresmenge in einem anderen Band als die Planmenge, ändert sich der Preis im Verhältnis der
 *     Bandpreise. Außerhalb aller Bänder bleibt der Angebotspreis (gezählt, weil dann neu verhandelt würde).
 *   - Mindestmengen: abgerechnet wird mindestens die garantierte Menge.
 * Selbstkosten aus dem Kern bei den simulierten Mengen (Treiber, gesetzte Fixanteile), dazu Kosten aus Ereignissen. Umlagen als
 * Anteil am Umsatz wie im Plan. Das Risiko wird nicht als Kosten abgezogen: Ohne Schwankung ist das Ergebnis EBITA + Risiko des Plans.
 */
(function (root) {
  'use strict';
  var K = root.PZKALK || (typeof require !== 'undefined' ? require('./kalk-kern.js') : null);
  var MENGEN_ARTEN = ['stueck', 'stunde'], WIRKUNGEN = ['menge', 'personal', 'kosten', 'malus', 'malusAnteil'], QUELLEN = ['nachkalkulation', 'projekt'];
  var VERTEILUNGEN = ['dreieck', 'pert', 'gleich'];

  function ok(v) { return typeof v === 'number' && isFinite(v); }
  function num(v) { return ok(v) ? v : 0; }
  function pct(v) { return (v * 100).toFixed(1).replace('.', ',') + ' %'; }

  // ───────────── Parameter ─────────────
  // art 'faktor': Basis 1, 1,1 = +10 %; 'delta': Basis 0, wird addiert (Prozentpunkte als Anteil); 'wert': ersetzt den Wert.
  // spanne: halbe Breite des Vorschlags, symmetrisch um den Planwert.
  var KATALOG = {
    'menge.alle': { label: 'Alle Leistungsmengen', gruppe: 'Mengen', art: 'faktor', spanne: 0.1 },
    tarif: { label: 'Tarifsteigerung je Jahr', gruppe: 'Personal', art: 'delta', spanne: 0.01 },
    personal: { label: 'Personalbedarf (Leistungsgrad)', gruppe: 'Personal', art: 'faktor', spanne: 0.075 },
    krankheit: { label: 'Krankheitstage je MA', gruppe: 'Personal', art: 'wert', spanne: 3 },
    inflation: { label: 'Inflation je Jahr', gruppe: 'Sachkosten', art: 'delta', spanne: 0.015 },
    'block.miete': { label: 'Mietpreise', gruppe: 'Sachkosten', art: 'faktor', spanne: 0.075 },
    'block.opex': { label: 'Betriebskosten (Leasing, Energie)', gruppe: 'Sachkosten', art: 'faktor', spanne: 0.15 },
    'block.fremd': { label: 'Fremdleistungen', gruppe: 'Sachkosten', art: 'faktor', spanne: 0.1 },
    capex: { label: 'Investitionspreise', gruppe: 'Sachkosten', art: 'faktor', spanne: 0.1 },
    fremdsatz: { label: 'Stundensatz Fremdpersonal', gruppe: 'Personal', art: 'faktor', spanne: 0.05 },
    anlauf: { label: 'Dauer des Anlaufs', gruppe: 'Personal', art: 'faktor', spanne: 0.5 },
    saison: { label: 'Ausprägung der Saisonspitze', gruppe: 'Personal', art: 'faktor', spanne: 0.5 }
  };
  function mengenBausteine(P) {
    return (P.preise || []).filter(function (p) { return MENGEN_ARTEN.indexOf(p.art || 'stueck') >= 0 && (p.status || 'plan') === 'plan' && !p.option; });
  }
  function krankheitPlan(P) { return ok((P.kalender || {}).krankheit) ? P.kalender.krankheit : 15; }
  // Beschreibung eines Parameters nach seiner Kennung, null wenn unbekannt
  function definition(id, P) {
    var d = KATALOG[id], t = String(id).split('.');
    if (!d && t[0] === 'menge' && t[1] === 'pb') {
      var pb = mengenBausteine(P).filter(function (p) { return p.id === t.slice(2).join('.'); })[0];
      d = pb ? { label: 'Menge ' + (pb.name || pb.id), gruppe: 'Mengen', art: 'faktor', spanne: 0.1 } : null;
    } else if (!d && t[0] === 'block' && K.POS_BLOECKE.indexOf(t[1]) >= 0) d = { label: 'Kosten ' + t[1], gruppe: 'Sachkosten', art: 'faktor', spanne: 0.1 };
    if (!d) return null;
    return { id: id, label: d.label, gruppe: d.gruppe, art: d.art, spanne: d.spanne, basis: d.art === 'faktor' ? 1 : d.art === 'delta' ? 0 : krankheitPlan(P) };
  }
  function vorschlagParam(d, sp) {
    var h = ok(sp) ? sp : d.spanne, lo = d.basis - h;
    if (d.art === 'wert' || d.art === 'faktor') lo = Math.max(0, lo);
    return { id: d.id, label: d.label, gruppe: d.gruppe, art: d.art, basis: d.basis, lo: lo, hi: d.basis + h, modus: d.basis, quelle: 'vorschlag' };
  }
  function parameterVorschlag(P, o) {
    o = o || {}; var sp = ok(o.spanneMenge) ? o.spanneMenge : null, out = [];
    function add(id, s) { out.push(vorschlagParam(definition(id, P), s)); }
    add('menge.alle', sp);
    if (o.einzeln) mengenBausteine(P).forEach(function (p) { add('menge.pb.' + p.id, sp); });
    add('tarif'); add('personal'); add('krankheit'); add('inflation');
    var bl = {}; (P.positionen || []).forEach(function (p) { bl[p.block] = 1; });
    ['miete', 'opex', 'fremd'].forEach(function (b) { if (bl[b]) add('block.' + b); });
    if ((P.capex || []).length) add('capex');
    var spSatz = P.spitze && [P.spitze].concat(Object.keys(P.spitze.lohngruppen || {}).map(function (lg) { return P.spitze.lohngruppen[lg] || {}; })).some(function (r) { return ok(r.stundensatz); });
    if ((P.personal || []).some(function (f) { return f.herkunft === 'fremd'; }) || spSatz) add('fremdsatz');
    if (P.anlauf && P.anlauf.leistungsgrad > 0 && P.anlauf.leistungsgrad < 1 && P.anlauf.monate > 0 && (P.personal || []).length) add('anlauf');
    if ((P.preise || []).some(function (p) { return Array.isArray(p.saison) && p.saison.length === 12; }) && (P.personal || []).some(function (f) { return f.herkunft !== 'fremd'; })) add('saison');
    return out;
  }
  function schief(p) {
    var w = Math.max(1e-12, p.hi - p.lo);
    return Math.abs((p.hi - p.basis) - (p.basis - p.lo)) > 1e-9 * w + 1e-12 || Math.abs((ok(p.modus) ? p.modus : p.basis) - p.basis) > 1e-9 * w + 1e-12;
  }
  // Vorschlag plus Spannen aus der Projektakte (P.risiko.parameter); eine Spanne mit gleicher Kennung ersetzt den Vorschlag
  function parameter(P, o) {
    var params = parameterVorschlag(P, o), fehler = [], hinweise = [], R = P.risiko || {};
    (Array.isArray(R.parameter) ? R.parameter : []).forEach(function (e, i) {
      var n = 'risiko.parameter[' + i + ']' + (e && e.id ? ' (' + e.id + ')' : ''), d = e && definition(e.id, P);
      if (!d) { fehler.push(n + ': Parameter unbekannt'); return; }
      var p = { id: d.id, label: d.label, gruppe: d.gruppe, art: d.art, basis: d.basis, lo: e.lo, hi: e.hi, modus: ok(e.modus) ? e.modus : d.basis,
        verteilung: e.verteilung, an: e.an, quelle: e.quelle || 'projekt', stand: e.stand || '', begruendung: e.begruendung || '' };
      if (!ok(p.lo) || !ok(p.hi) || (p.an !== false && !(p.hi > p.lo))) { fehler.push(n + ': untere Grenze muss kleiner als die obere sein'); return; }
      if (p.verteilung !== undefined && VERTEILUNGEN.indexOf(p.verteilung) < 0) { fehler.push(n + ': Verteilung „' + p.verteilung + '“ unbekannt (' + VERTEILUNGEN.join(', ') + ')'); return; }
      if (QUELLEN.indexOf(p.quelle) < 0) { fehler.push(n + ': Quelle „' + p.quelle + '“ unbekannt (' + QUELLEN.join(', ') + ')'); return; }
      if (p.modus < p.lo || p.modus > p.hi) hinweise.push(n + ': häufigster Wert liegt außerhalb der Spanne und wird auf sie begrenzt');
      if (p.quelle !== 'nachkalkulation' && schief(p) && !p.begruendung) fehler.push(n + ': schiefe Spanne braucht eine Begründung (sonst symmetrisch um den Planwert)');
      var k = params.map(function (x) { return x.id; }).indexOf(p.id);
      if (k >= 0) params[k] = p; else params.push(p);
    });
    return { params: params, fehler: fehler, hinweise: hinweise };
  }
  // Herkunft der Spannen: Urteil nur, wenn jede verwendete Spanne aus der Nachkalkulation stammt
  function grundlage(params) {
    var aktiv = params.filter(function (p) { return p.an !== false; }), z = { vorschlag: 0, projekt: 0, nachkalkulation: 0 };
    aktiv.forEach(function (p) { z[p.quelle === 'nachkalkulation' ? 'nachkalkulation' : p.quelle === 'vorschlag' ? 'vorschlag' : 'projekt']++; });
    var gruende = [];
    if (z.vorschlag) gruende.push(z.vorschlag + (z.vorschlag === 1 ? ' Spanne ist ein Vorschlag' : ' Spannen sind Vorschläge'));
    if (z.projekt) gruende.push(z.projekt + (z.projekt === 1 ? ' Spanne ist im Projekt gesetzt' : ' Spannen sind im Projekt gesetzt'));
    return { kalibriert: aktiv.length > 0 && z.nachkalkulation === aktiv.length, anzahl: z, gruende: gruende };
  }

  // ───────────── Ereignisse ─────────────
  // Malus (Nr. 117): 'malus' = Betrag je Vorfall × Vorfälle je Jahr; 'malusAnteil' = Anteil am Monatsumsatz des Plans × betroffene Monate je Jahr.
  // Wirkt nur in der Risikobewertung und damit auf den Vorschlag zum Risikosatz, nie auf Kosten oder Preise des Angebots.
  function istMalus(e) { return e.wirkung === 'malus' || e.wirkung === 'malusAnteil'; }
  function malusFehler(e) {
    var f = [], anteil = e.wirkung === 'malusAnteil';
    if (!istMalus(e)) return f;
    if (!anteil && !ok(e.betrag)) f.push('Betrag fehlt');
    if (!(ok(e.anzahl) && e.anzahl >= 0)) f.push((anteil ? 'betroffene Monate' : 'Vorfälle') + ' je Jahr fehlen');
    else if (anteil && e.anzahl > 12) f.push('höchstens 12 betroffene Monate je Jahr');
    if (anteil && !(ok(e.satz) && e.satz >= 0 && e.satz <= 1)) f.push('Anteil am Monatsumsatz fehlt (z. B. 2 %)');
    return f;
  }
  function planUmsatz(B, j) { return B.pb.reduce(function (s, p) { return s + (ok(p.preise[j]) ? p.preise[j] * num(p.mengen[j]) : 0); }, 0); }
  // Angebrochene Jahre: Vorfälle und betroffene Monate anteilig
  function malusKosten(e, B, jahre) {
    return jahre.reduce(function (s, j) {
      return s + (e.wirkung === 'malus' ? e.betrag * e.anzahl * num(B.R0.monate[j]) / 12 : e.satz * planUmsatz(B, j) * e.anzahl / 12);
    }, 0);
  }
  function ereignisse(P) {
    var liste = [], fehler = [], hinweise = [], R = P.risiko || {}, ach = K.zeitachse(P.zeitraum.sop, P.zeitraum.eop, false), J = ach.jahre;
    var mengenIds = mengenBausteine(P).map(function (p) { return p.id; });
    (Array.isArray(R.ereignisse) ? R.ereignisse : []).forEach(function (e, i) {
      var n = 'risiko.ereignisse[' + i + ']' + (e && (e.name || e.id) ? ' (' + (e.name || e.id) + ')' : ''), f0 = fehler.length;
      if (!e || typeof e !== 'object') { fehler.push(n + ': kein Objekt'); return; }
      if (!(ok(e.wahrscheinlichkeit) && e.wahrscheinlichkeit > 0 && e.wahrscheinlichkeit <= 1)) fehler.push(n + ': Wahrscheinlichkeit muss über 0 und höchstens 1 sein');
      if (WIRKUNGEN.indexOf(e.wirkung) < 0) fehler.push(n + ': Wirkung „' + e.wirkung + '“ unbekannt (' + WIRKUNGEN.join(', ') + ')');
      if (e.wirkung === 'menge' && !(ok(e.faktor) && e.faktor >= 0)) fehler.push(n + ': Faktor auf die Mengen fehlt (z. B. 0,8)');
      if (e.wirkung === 'personal' && !(ok(e.faktor) && e.faktor > 0)) fehler.push(n + ': Faktor auf den Personalbedarf fehlt (z. B. 1,15)');
      if (e.wirkung === 'kosten' && !ok(e.betrag)) fehler.push(n + ': Betrag fehlt');
      malusFehler(e).forEach(function (t) { fehler.push(n + ': ' + t); });
      var von = e.abJahr === undefined ? J[0] : e.abJahr, bis = e.bisJahr === undefined ? (e.wirkung === 'kosten' ? von : J[J.length - 1]) : e.bisJahr;
      if (J.indexOf(von) < 0 || J.indexOf(bis) < 0 || bis < von) fehler.push(n + ': Jahre ' + von + ' bis ' + bis + ' liegen nicht in der Laufzeit ' + J[0] + '–' + J[J.length - 1]);
      var preise = Array.isArray(e.preise) && e.preise.length ? e.preise : mengenIds;
      preise.forEach(function (id) { if (mengenIds.indexOf(id) < 0) fehler.push(n + ': Preisbaustein „' + id + '“ hat keine Planmenge'); });
      if (fehler.length > f0) return;
      if (!e.begruendung) hinweise.push(n + ': Begründung fehlt (Quelle der Wahrscheinlichkeit und der Wirkung)');
      liste.push({ id: e.id, label: e.name || e.id, wahrscheinlichkeit: e.wahrscheinlichkeit, wirkung: e.wirkung, faktor: e.faktor, betrag: e.betrag, satz: e.satz, anzahl: e.anzahl,
        von: von, bis: bis, preise: e.wirkung === 'menge' ? preise : null, begruendung: e.begruendung || '' });
    });
    return { liste: liste, fehler: fehler, hinweise: hinweise };
  }

  // ───────────── Parameter und Ereignisse auf eine Projektkopie anwenden ─────────────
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
  // Jahreswerte mit „wie Vorjahr“ auflösen und in den Jahren von–bis mit f malnehmen
  function skaliereJahre(x, f, jahre, von, bis) {
    if (x === undefined || x === null) return x;
    var o = {}, letzter;
    jahre.forEach(function (j) {
      var v = ok(x) ? x : (x[j] !== undefined ? x[j] : letzter);
      if (x[j] !== undefined) letzter = x[j];
      if (v === undefined) return;
      o[j] = ok(v) && j >= von && j <= bis ? v * f : v;
    });
    return o;
  }
  // Indizes (Nr. 84) ersetzen Steigerung und Inflation; der Parameter verschiebt deshalb auch die Indizes der betroffenen Kostenarten
  function schiebeIndex(c, arten, v) {
    var ids = {}, Z = c.indexZuordnung || {};
    arten.forEach(function (a) { if (Z[a]) ids[Z[a]] = 1; });
    if (arten.indexOf('opex') >= 0) (c.positionen || []).forEach(function (q) { if (q.index) ids[q.index] = 1; });
    (c.indizes || []).forEach(function (x) { if (ids[x.id]) x.werte = addiere(x.werte, v); });
  }
  function wende(c, m, p, v, B) {
    var t = p.id.split('.');
    if (t[0] === 'menge') {
      (t[1] === 'alle' ? mengenBausteine(c) : (c.preise || []).filter(function (q) { return q.id === t.slice(2).join('.'); }))
        .forEach(function (q) { m[q.id] = skaliere(m[q.id] === undefined ? 1 : m[q.id], v); });
    } else if (p.id === 'tarif') {
      var L = c.lohn = c.lohn || {};
      L.steigerungStandard = addiere(L.steigerungStandard, v); L.steigerungOverhead = addiere(L.steigerungOverhead, v);
      Object.keys(L.steigerung || {}).forEach(function (lg) { L.steigerung[lg] = addiere(L.steigerung[lg], v); });
      schiebeIndex(c, ['lohn', 'overhead'], v);
      if (c.preisformel && c.preisformel.lohnsteigerung !== undefined) c.preisformel.lohnsteigerung = addiere(c.preisformel.lohnsteigerung, v);
    } else if (p.id === 'inflation') {
      c.kalender = c.kalender || {}; c.kalender.inflation = addiere(c.kalender.inflation, v);
      schiebeIndex(c, ['opex', 'miete', 'fremd', 'sopro'], v);
      if (c.preisformel && c.preisformel.inflation !== undefined) c.preisformel.inflation = addiere(c.preisformel.inflation, v);
    } else if (p.id === 'krankheit') {
      var kr0 = krankheitPlan(c); c.kalender = c.kalender || {}; c.kalender.krankheit = v;
      // R6: Brutto-FTE aus der Übergabe sind für die Krankheit des Plans gerechnet. Mehr Krankheit braucht mehr Köpfe für dieselben
      // Stunden: Brutto-FTE × Anwesenheit Plan ÷ Anwesenheit im Lauf (sonst wäre der Parameter mit Übergabe fast wirkungslos)
      if (B && B.R0 && B.R0.kalender) (c.personal || []).forEach(function (f) {
        if (f.herkunft === 'fremd' || f.fteBrutto === undefined || f.fteBrutto === null) return;
        var o = {}, letzt = typeof f.fteBrutto === 'number' ? f.fteBrutto : undefined;
        B.jahre.forEach(function (j) {
          if (typeof f.fteBrutto === 'object' && ok(f.fteBrutto[j])) letzt = f.fteBrutto[j];
          var kj = B.R0.kalender[j], a0 = kj ? kj.anwesenheit : 0, a1 = a0 - (v - kr0);
          if (ok(letzt)) o[j] = a0 > 0 && a1 > 0 ? letzt * a0 / a1 : letzt;
        });
        f.fteBrutto = o;
      });
    }
    else if (p.id === 'personal') {
      (c.personal || []).forEach(function (f) { ['fteBrutto', 'fteNetto', 'stunden', 'pausenStunden'].forEach(function (k) { if (f[k] !== undefined && f[k] !== null) f[k] = skaliere(f[k], v); }); });
    } else if (t[0] === 'block') (c.positionen || []).forEach(function (q) { if (q.block === t[1]) q.preisMonat = skaliere(q.preisMonat, v); });
    else if (p.id === 'capex') (c.capex || []).forEach(function (q) { q.preis = skaliere(q.preis, v); if (q.restwert !== undefined) q.restwert = skaliere(q.restwert, v); });
    else if (p.id === 'anlauf') { if (c.anlauf && ok(c.anlauf.monate)) c.anlauf.monate = Math.max(0, c.anlauf.monate * v); }
    // Saison: Abstand jedes Monatsfaktors vom Mittel des Profils × v (v = 0 flach, 2 doppelt so ausgeprägt), nie unter 0
    else if (p.id === 'saison') (c.preise || []).forEach(function (q) {
      if (!Array.isArray(q.saison) || q.saison.length !== 12) return;
      var m = q.saison.reduce(function (a, x) { return a + (ok(x) ? x : 0); }, 0) / 12;
      q.saison = q.saison.map(function (x) { return Math.max(0, m + ((ok(x) ? x : 0) - m) * v); });
    });
    else if (p.id === 'fremdsatz') {
      (c.personal || []).forEach(function (f) { if (f.herkunft === 'fremd') f.stundensatz = skaliere(f.stundensatz, v); });
      // auch der Stundensatz der Spitzenabdeckung durch Fremdpersonal (Nr. 32)
      if (c.spitze) [c.spitze].concat(Object.keys(c.spitze.lohngruppen || {}).map(function (lg) { return c.spitze.lohngruppen[lg] || {}; })).forEach(function (r) { if (ok(r.stundensatz)) r.stundensatz *= v; });
    }
  }
  // gibt zusätzliche Kosten zurück
  function wendeEreignis(c, m, e, B) {
    if (e.wirkung === 'menge') {
      e.preise.forEach(function (id) {
        var f = m[id] === undefined ? 1 : m[id], o = {};
        B.jahre.forEach(function (j) { var w = ok(f) ? f : (ok(f[j]) ? f[j] : 1); o[j] = j >= e.von && j <= e.bis ? w * e.faktor : w; });
        m[id] = o;
      });
      return 0;
    }
    if (e.wirkung === 'personal') {
      (c.personal || []).forEach(function (f) { ['fteBrutto', 'fteNetto', 'stunden', 'pausenStunden'].forEach(function (k) { if (f[k] !== undefined && f[k] !== null) f[k] = skaliereJahre(f[k], e.faktor, B.jahre, e.von, e.bis); }); });
      return 0;
    }
    var betroffen = B.jahre.filter(function (j) { return j >= e.von && j <= e.bis; });
    return istMalus(e) ? malusKosten(e, B, betroffen) : e.betrag * betroffen.length;
  }

  // ───────────── Bewertung ─────────────
  function band(baender, f) {
    for (var i = 0; i < baender.length; i++) if (f >= baender[i].von - 1e-9 && f <= baender[i].bis + 1e-9) return baender[i];
    return null;
  }
  // Abgerechnete Menge je Jahr: mindestens die vertragliche Mindestmenge
  function abgerechnet(p, mengen, jahre) { var m = {}; jahre.forEach(function (j) { m[j] = Math.max(num(mengen[j]), p.mindest ? num(p.mindest[j]) : 0); }); return m; }
  // ebita, marge: nach Risikozuschlag. Die Simulation rechnet das eingetretene Risiko als Kosten; ihr Plan ist das Ergebnis, wenn der
  // Zuschlag ganz verbraucht wird. Damit gilt hier die Zielmarge der Gesellschaft unverändert (Nr. 6)
  function basis(P) {
    var R0 = K.rechne(P);
    if (R0.gesperrt) return { gesperrt: true, fehler: R0.fehler };
    var jahre = R0.jahre, lzu0 = R0.laufzeitumsatz.angebot, uml0 = R0.ueberleitung.umlagen, ris0 = R0.ueberleitung.risiko, plan = {};
    R0.kostentraeger.forEach(function (p) { plan[p.id] = p.mengen; });
    var pb = R0.kostentraeger.filter(function (p) { return p.imLaufzeitumsatz; }).map(function (p) {
      var sM = 0, sU = 0, bd = Array.isArray(p.baender) && p.baender.length ? p.baender : null;
      jahre.forEach(function (j) { if (ok(p.preise[j])) { sM += num(p.mengen[j]); sU += p.preise[j] * num(p.mengen[j]); } });
      var pBand = bd ? band(bd, 1) : null;
      return { id: p.id, name: p.name, preise: p.preise, mengen: p.mengen, mindest: p.mindestmengen, baender: bd, staffel: p.staffel, saison: p.saison, nachkommastellen: p.stellen,
        bezugspreis: pBand && ok(pBand.preis) ? pBand.preis : (sM ? sU / sM : null), regel: p.preisregel, personalanteil: p.personalanteil, festanteil: p.festanteil,
        I0: p.preisregel === 'gleitklausel' || p.preisregel === 'kunde' ? K.preisIndex(P, p.preisregel, p.personalanteil, p.festanteil) : null };
    });
    R0.kostentraeger.forEach(function (p) { if (p.umsatzIst) pb.forEach(function (q) { if (q.id === p.id) q.istPlan = p.umsatzIst; }); });
    pb.forEach(function (p) { if (p.istPlan) p.umsatz0 = umsatzVon(P, p, p.mengen, p.I0, jahre, { jahre: 0, ausserhalb: 0 }); });
    return { P: P, js: JSON.stringify(P), R0: R0, jahre: jahre, laufzeitumsatz: lzu0, umlagen: uml0, umlagenQuote: lzu0 ? uml0 / lzu0 : 0, risiko: ris0,
      selbstkosten: R0.ueberleitung.selbstkosten, ebita: R0.ueberleitung.ebita - ris0, marge: lzu0 ? (R0.ueberleitung.ebita - ris0) / lzu0 : null, plan: plan, pb: pb };
  }
  // Umsatz eines Preisbausteins über die Laufzeit bei anderen Mengen; bd zählt die Jahre mit Mengenbändern und außerhalb der Bänder
  function umsatzVon(c, p, mengen, I1, jahre, bd) {
    var ums = 0;
    if (p.staffel) {   // Jahre ohne Preis zählen nicht (Nr. 77): kein Grundpreis ohne Menge
      var S = K.staffelUmsatz(c, p, abgerechnet(p, mengen, jahre), I1).je;
      jahre.forEach(function (j) { if (ok(p.preise[j])) ums += S[j].umsatz; });
      return ums;
    }
    jahre.forEach(function (j) {
      var pr = p.preise[j]; if (!ok(pr)) return;
      var q = num(mengen[j]);
      pr = pr * bandFaktor(p, q, num(p.mengen[j]), bd);
      if (I1 && p.I0[j]) pr = pr * I1[j] / p.I0[j];
      ums += pr * (p.mindest ? Math.max(q, num(p.mindest[j])) : q);
    });
    return ums;
  }
  function bandFaktor(p, q, pl, bd) {
    if (!p.baender || !(pl > 0)) return 1;
    var b = band(p.baender, q / pl); bd.jahre++;
    if (!b) bd.ausserhalb++;
    return b && ok(b.preis) && p.bezugspreis ? b.preis / p.bezugspreis : 1;
  }
  // Abrechnung nach Ist-Kosten (Nr. 102): Der Kunde zahlt für diese Kosten den Betrag des Laufs mit Handling statt des Anteils im
  // Angebotspreis. Bei Planwerten ist der Ausgleich null, auch wenn der Preis von Hand gesetzt ist.
  function istAusgleich(p, umsatz, sz) { return p.umsatz0 ? num(sz.umsatzIst) - p.istPlan * umsatz / p.umsatz0 : 0; }
  function lauf(B, params, werte, an) {
    var c = JSON.parse(B.js), m = {}, extra = 0;
    (params || []).forEach(function (p, k) { wende(c, m, p, werte[k], B); });
    (an || []).forEach(function (e) { extra += wendeEreignis(c, m, e, B); });
    var mengen = {};
    Object.keys(m).forEach(function (id) {
      var f = m[id], pl = B.plan[id]; if (!pl) return;
      mengen[id] = {}; B.jahre.forEach(function (j) { mengen[id][j] = num(pl[j]) * (ok(f) ? f : (ok(f[j]) ? f[j] : 1)); });
    });
    var R = K.rechne(c, { mengen: mengen });
    if (R.gesperrt) return null;
    var sz = R.szenario, ums = 0, bd = { jahre: 0, ausserhalb: 0 };
    B.pb.forEach(function (p) {
      var u = umsatzVon(c, p, sz.mengen[p.id], p.I0 ? K.preisIndex(c, p.regel, p.personalanteil, p.festanteil) : null, B.jahre, bd);
      ums += u + (p.istPlan ? istAusgleich(p, u, sz.kostentraeger[p.id]) : 0);
    });
    // Ergebnis vor kalkulatorischen Zinsen wie das EBITA (Nr. 25): Zinsen in den Selbstkosten zählen nicht
    var kosten = sz.selbstkosten - num(sz.zinsenSumme) - num(sz.optionen) + extra, ul = ums * B.umlagenQuote, erg = ums - kosten - ul;
    return { umsatz: ums, selbstkosten: kosten, umlagen: ul, ergebnis: erg, marge: ums ? erg / ums : null, szenario: sz, baender: bd };
  }

  // Gemeinsame Vorbereitung für Tornado und Kipppunkte
  function vorbereiten(P, o) {
    o = o || {};
    if (o.vorbereitet) return o.vorbereitet;
    var pr = o.params ? { params: o.params, fehler: [], hinweise: [] } : parameter(P, o), ev = o.ereignisse ? { liste: o.ereignisse, fehler: [], hinweise: [] } : ereignisse(P);
    var fehler = pr.fehler.concat(ev.fehler);
    if (fehler.length) return { gesperrt: true, fehler: fehler };
    var B = basis(P);
    if (B.gesperrt) return B;
    var params = pr.params.filter(function (p) { return p.an !== false; });
    var werte0 = params.map(function (p) { return p.basis; }), merk = {}, plan = null;
    return { B: B, params: params, ereignisse: ev.liste, werte0: werte0, hinweise: pr.hinweise.concat(ev.hinweise),
      plan: function () { return plan || (plan = lauf(B, params, werte0, [])); },
      // nur Parameter k auf dem Wert v; jeder Punkt wird einmal gerechnet und gilt für Tornado und Kipppunkte
      punkt: function (k, v) { var s = k + '|' + v; if (!(s in merk)) merk[s] = lauf(B, params, mit(werte0, k, v), []); return merk[s]; } };
  }
  // Kipppunkte und Tornado in einem Zug (gemeinsame Vorbereitung und Punkte) → { kipppunkte, tornado }
  function kippUndTornado(P, o) {
    var V = vorbereiten(P, o), x = Object.assign({}, o, { vorbereitet: V });
    return { kipppunkte: kipppunkte(P, x), tornado: tornado(P, x) };
  }
  function mit(werte, k, v) { var w = werte.slice(); w[k] = v; return w; }

  // Tornado: je Parameter das Ergebnis an der unteren und oberen Grenze (alle anderen auf dem Planwert), je Ereignis bei Eintritt
  function tornado(P, o) {
    var V = vorbereiten(P, o); if (V.gesperrt) return V;
    var B = V.B, L0 = V.plan(), zeilen = [];
    V.params.forEach(function (p, k) {
      var a = V.punkt(k, p.lo), b = V.punkt(k, p.hi);
      if (!a || !b) return;
      zeilen.push({ typ: 'parameter', id: p.id, label: p.label, gruppe: p.gruppe, art: p.art, basis: p.basis, lo: p.lo, hi: p.hi, quelle: p.quelle,
        ergebnisLo: a.ergebnis, ergebnisHi: b.ergebnis, margeLo: a.marge, margeHi: b.marge, wirkung: Math.abs(b.ergebnis - a.ergebnis) });
    });
    V.ereignisse.forEach(function (e) {
      var a = lauf(B, V.params, V.werte0, [e]); if (!a) return;
      zeilen.push({ typ: 'ereignis', id: e.id, label: e.label, wahrscheinlichkeit: e.wahrscheinlichkeit, ergebnisLo: L0.ergebnis, ergebnisHi: a.ergebnis,
        margeLo: L0.marge, margeHi: a.marge, wirkung: Math.abs(a.ergebnis - L0.ergebnis), erwartet: e.wahrscheinlichkeit * (a.ergebnis - L0.ergebnis) });
    });
    zeilen.sort(function (x, y) { return y.wirkung - x.wirkung; });
    return { basis: { umsatz: L0.umsatz, ergebnis: L0.ergebnis, marge: L0.marge }, zielmarge: ok(P.zielmarge) ? P.zielmarge : null, zeilen: zeilen, hinweise: V.hinweise };
  }

  // Kipppunkte: je Parameter (alle anderen auf dem Planwert) der Wert, an dem die Marge die Zielmarge bzw. null erreicht.
  // Gesucht wird in der Richtung, in der die Marge sinkt, bis zu einer weiten Grenze; die Spanne sagt, ob der Punkt in ihr liegt.
  var GRENZE = { faktor: [0.01, 3], delta: [-0.1, 0.1] };
  // Rundung der Preise ist kein Verfehlen der Zielmarge (Nr. 96)
  function zielGrenze(marge, ziel) { return K.haeltZiel(marge, ziel) ? Math.min(ziel, marge) : ziel; }
  function kipppunkte(P, o) {
    o = o || {};
    var V = vorbereiten(P, o); if (V.gesperrt) return V;
    var ziel = ok(o.zielmarge) ? o.zielmarge : (ok(P.zielmarge) ? P.zielmarge : null), L0 = V.plan(), zeilen = [];
    var grenzeZiel = zielGrenze(L0.marge, ziel);
    V.params.forEach(function (p, k) {
      function marge(v) { var L = V.punkt(k, v); return L && L.marge !== null ? L.marge : -Infinity; }
      var mLo = marge(p.lo), mHi = marge(p.hi), z = { id: p.id, label: p.label, gruppe: p.gruppe, art: p.art, basis: p.basis, lo: p.lo, hi: p.hi, quelle: p.quelle,
        margeLo: mLo, margeHi: mHi, kritisch: null, ziel: null, verlust: null };
      if (Math.abs(mHi - mLo) < 1e-12) { zeilen.push(z); return; }
      var runter = mLo < mHi, g = GRENZE[p.art] || [0, p.basis + 60], grenze = runter ? g[0] : g[1];
      z.kritisch = runter ? 'unten' : 'oben';
      function suche(schwelle) {
        if (L0.marge < schwelle) return { wert: p.basis, abstand: 0, bereits: true, inSpanne: true };
        if (marge(grenze) >= schwelle) return { wert: null, jenseits: grenze, inSpanne: false };
        // eingeschlossene Sekante (Illinois): bei a erreicht, bei b verfehlt; die Marge ist im Parameter fast linear, daher wenige Durchrechnungen.
        // Nicht rechenbare Punkte (gesperrt, -Infinity) und Stufen (Rundung der Preise) fangen die Halbierung und das Illinois-Gewicht ab.
        var a = p.basis, b = grenze, fa = L0.marge - schwelle, fb = marge(b) - schwelle, zuletzt = 0, tol = 1e-9 * Math.max(1, Math.abs(p.basis)), w = null;
        for (var i = 0; i < 100 && Math.abs(b - a) > tol; i++) {
          var c = isFinite(fa) && isFinite(fb) && fa !== fb ? (a * fb - b * fa) / (fb - fa) : (a + b) / 2;
          if (!(c > Math.min(a, b) && c < Math.max(a, b)) || i % 8 === 7) c = (a + b) / 2;
          var fc = marge(c) - schwelle;
          if (fc >= 0) { if (fc < 1e-12) { w = c; break; } a = c; fa = fc; if (zuletzt === 1) fb /= 2; zuletzt = 1; }
          else { b = c; fb = fc; if (zuletzt === -1) fa /= 2; zuletzt = -1; }
        }
        if (w === null) w = (a + b) / 2;
        return { wert: w, abstand: p.art === 'faktor' ? w - 1 : w - p.basis, bereits: false, inSpanne: w >= p.lo - 1e-12 && w <= p.hi + 1e-12 };
      }
      if (ziel !== null) z.ziel = suche(grenzeZiel);
      z.verlust = suche(0);
      zeilen.push(z);
    });
    // zuerst die Punkte, die am nächsten am Plan liegen (gemessen an der halben Breite der Spanne)
    function naehe(z) { var s = z.ziel || z.verlust; return !s || s.wert === null ? Infinity : Math.abs(s.wert - z.basis) / Math.max(1e-12, (z.hi - z.lo) / 2); }
    zeilen.sort(function (a, b) { return naehe(a) - naehe(b); });
    var hinweise = V.hinweise.slice();
    if (ziel === null) hinweise.push('Ziel-EBITA-Marge der Gesellschaft fehlt: Kipppunkte nur für die Gewinnschwelle');
    else if (!K.haeltZiel(L0.marge, ziel)) hinweise.push('Die Planmarge ohne Risikozuschlag (' + pct(L0.marge) + ') liegt schon unter der Ziel-EBITA-Marge (' + pct(ziel) + ')');
    return { basis: { umsatz: L0.umsatz, ergebnis: L0.ergebnis, marge: L0.marge }, zielmarge: ziel, zeilen: zeilen, hinweise: hinweise };
  }

  var API = { KATALOG: KATALOG, WIRKUNGEN: WIRKUNGEN, QUELLEN: QUELLEN, VERTEILUNGEN: VERTEILUNGEN,
    parameterVorschlag: parameterVorschlag, parameter: parameter, definition: definition, schief: schief, grundlage: grundlage, ereignisse: ereignisse,
    basis: basis, lauf: lauf, tornado: tornado, kipppunkte: kipppunkte, kippUndTornado: kippUndTornado, wende: wende, mengenBausteine: mengenBausteine };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PZKALKRISIKO = API;
})(typeof window !== 'undefined' ? window : this);
