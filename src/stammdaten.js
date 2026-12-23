/* Stammdaten einer Gesellschaft für die Kalkulation (OFFENE-PUNKTE.md, Abschnitt Stammdaten).
 * Technisch vorgesehen, in der Oberfläche noch abgeschaltet (FUNKTIONEN.stammdaten in src/app/01-grundlagen.js): Die Werte liefern
 * Controlling und Lohnbuchhaltung; bis sie vorliegen, trägt jedes Projekt seine Sätze selbst.
 * Reine Funktionen ohne Oberfläche; Browser: window.PZKALKSTAMM (lädt nach window.PZKALK und window.PZKALKV), Node: require.
 *
 *   FORMAT, FORMAT_VERSION       Kennung der Datei („calc-stammdaten“)
 *   FELDER                       Felder der Projektakte, die aus den Stammdaten kommen (Pfad wie in der Projektakte)
 *   pruefe(S)                    Datei prüfen → { ok, fehler, hinweise }
 *   vorlage(P, meta)             Stammdatendatei aus den Werten eines Projekts (Ausgangspunkt für Controlling)
 *   anwenden(P, S, o)            leere Felder des Projekts aus den Stammdaten füllen (o.ueberschreiben: alle), Spannen aus der
 *                                Nachkalkulation ergänzen, Stand vermerken → { projekt, gesetzt, abweichend, hinweise }
 *   abweichungen(P, S)           Felder, in denen das Projekt von den Stammdaten abweicht → [{ pfad, projekt, stamm }]
 *   mietnebenkosten(S)           Referenzsätze der Mietnebenkosten (€/m² und Monat) → { posten, summe }
 *   nebenkostenPosition(S, f, o) Monatsposition Mietnebenkosten für f m² aus dem Referenzsatz
 *   historieEintrag(stand, e)    Eintrag für die Historie früherer Angebote aus einem eingefrorenen Stand und dem Ausgang (P.ergebnis)
 *   richtwerte(R, S)             Richtwerte aus der Historie der Stammdaten (src/varianten.js richtwerte)
 *
 * Datei: { format, formatVersion, gesellschaft: { id, name }, stand (z. B. 2027-01), gueltigAb, saetze: { standard, <Block> },
 *   zielmarge, risikoschwelle, lohn: { … }, kalender: { … }, kapital: { … }, abruf: { ffzAuslastung, ffzBetriebskosten },
 *   mietnebenkosten: [{ name, satz }], spannen: [{ id, lo, hi, modus, verteilung, begruendung }], historie: [{ titel, datum, ergebnis, kennzahlen }] }
 */
(function (root) {
  'use strict';
  var K = root.PZKALK || (typeof require !== 'undefined' ? require('./kalk-kern.js') : null);
  var V = root.PZKALKV || (typeof require !== 'undefined' ? require('./varianten.js') : null);
  var FORMAT = 'calc-stammdaten', FORMAT_VERSION = 1;

  // Felder der Projektakte aus den Stammdaten; art 'satz' (Anteil ≥ 0), 'zahl' (≥ 0), 'jw' (Zahl oder je Jahr), 'objekt' (je Schlüssel ergänzt)
  var FELDER = [
    { pfad: 'saetze.standard', art: 'objekt', label: 'Standardsätze der Gesellschaft' },
    { pfad: 'zielmarge', art: 'satz', label: 'Ziel-EBITA-Marge' },
    { pfad: 'gpMindest', art: 'satz', label: 'Mindest-GP-Marge im Walkaway' },
    { pfad: 'risikoschwelle', art: 'satz', label: 'Schwelle der Risikoprüfung' },
    { pfad: 'lohn.tarif', art: 'objekt', label: 'Tarif je Lohngruppe' },
    { pfad: 'lohn.steigerung', art: 'objekt', label: 'Lohnsteigerung je Lohngruppe' },
    { pfad: 'lohn.steigerungStandard', art: 'satz', label: 'Lohnsteigerung' },
    { pfad: 'lohn.steigerungOverhead', art: 'satz', label: 'Gehaltssteigerung indirektes Personal' },
    { pfad: 'lohn.praemien', art: 'satz', label: 'Prämien' },
    { pfad: 'lohn.svAG', art: 'satz', label: 'Sozialversicherung Arbeitgeber' },
    { pfad: 'lohn.uvAG', art: 'satz', label: 'Unfallversicherung' },
    { pfad: 'lohn.lohnnebengemeinkosten', art: 'satz', label: 'Lohnnebengemeinkosten' },
    { pfad: 'kalender.urlaub', art: 'zahl', label: 'Urlaubstage' },
    { pfad: 'kalender.freistellung', art: 'zahl', label: 'Freistellungstage' },
    { pfad: 'kalender.krankheit', art: 'zahl', label: 'Krankheitstage' },
    { pfad: 'kalender.stundenTag', art: 'zahl', label: 'Stunden je Tag' },
    { pfad: 'kalender.kundenAT', art: 'zahl', label: 'Arbeitstage des Kunden' },
    { pfad: 'kalender.azSchicht', art: 'zahl', label: 'Arbeitszeit je Schicht' },
    { pfad: 'kalender.inflation', art: 'jw', label: 'Inflation' },
    { pfad: 'kapital.zins', art: 'satz', label: 'kalkulatorischer Zins' },
    { pfad: 'kapital.wartung', art: 'satz', label: 'Wartung' },
    { pfad: 'kapital.gwgGrenze', art: 'zahl', label: 'GWG-Grenze' },
    { pfad: 'abruf.ffzAuslastung', art: 'satz', label: 'Auslastung der Flurförderzeuge (Regiesatz)' },
    { pfad: 'abruf.ffzBetriebskosten', art: 'satz', label: 'Betriebskosten der Flurförderzeuge (Regiesatz)' }
  ];

  function istObj(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }
  function leer(x) { return x === undefined || x === null || x === ''; }
  function zahl(v) { return typeof v === 'number' && isFinite(v); }
  function copy(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  function gleich(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function hole(o, pfad) { return pfad.split('.').reduce(function (a, k) { return a === undefined || a === null ? undefined : a[k]; }, o); }
  function setze(o, pfad, v) {
    var t = pfad.split('.'), a = o;
    t.slice(0, -1).forEach(function (k) { if (!istObj(a[k])) a[k] = {}; a = a[k]; });
    a[t[t.length - 1]] = v;
  }

  // ───────────── Prüfung ─────────────
  function margenHinweise(S, hinweise) {
    if (leer(S.gpMindest)) hinweise.push('gpMindest fehlt: Der Walkaway wird nicht gegen eine Mindest-GP-Marge geprüft');
    if (leer(S.zielmarge)) hinweise.push('zielmarge fehlt: Freigabe ohne Ziel-EBITA-Marge nur durch die Geschäftsführung');
  }
  function pruefe(S) {
    var fehler = [], hinweise = [];
    if (!istObj(S)) return { ok: false, fehler: ['Keine Stammdaten (kein Objekt)'], hinweise: hinweise };
    if (S.format !== FORMAT) fehler.push('Keine Stammdatendatei: format ist ' + JSON.stringify(S.format) + ' statt „' + FORMAT + '“');
    else if (S.formatVersion > FORMAT_VERSION) fehler.push('Formatversion ' + S.formatVersion + ' ist neuer als diese Version des Werkzeugs (' + FORMAT_VERSION + ')');
    if (!istObj(S.gesellschaft) || leer(S.gesellschaft.id)) fehler.push('gesellschaft.id fehlt');
    if (leer(S.stand)) fehler.push('stand fehlt (z. B. 2027-01): ohne Stand ist nicht nachvollziehbar, womit gerechnet wurde');
    function wert(v, pfad, art) {
      if (leer(v)) return;
      if ((art === 'jw' || art === 'jwZahl') && istObj(v)) { Object.keys(v).forEach(function (j) { if (!/^\d{4}$/.test(j)) fehler.push(pfad + '.' + j + ': Schlüssel ist kein Jahr'); wert(v[j], pfad + '.' + j, art === 'jwZahl' ? 'zahl' : 'satz'); }); return; }
      if (art === 'jw') art = 'satz'; else if (art === 'jwZahl') art = 'zahl';
      if (!zahl(v)) { fehler.push(pfad + ': ' + JSON.stringify(v) + ' ist keine Zahl'); return; }
      if (v < 0) fehler.push(pfad + ': negativ');
      if (art === 'satz' && v >= 1) fehler.push(pfad + ': ' + v + ' ist kein Anteil (unter 1, z. B. 0,06 für 6 %)');
    }
    FELDER.forEach(function (f) {
      var v = hole(S, f.pfad);
      if (f.art !== 'objekt') { wert(v, f.pfad, f.art); return; }
      if (leer(v)) return;
      if (!istObj(v)) { fehler.push(f.pfad + ': kein Objekt'); return; }
      Object.keys(v).forEach(function (k) { wert(v[k], f.pfad + '.' + k, f.pfad === 'lohn.tarif' ? 'jwZahl' : 'jw'); });
    });
    if (istObj(S.saetze)) {
      Object.keys(S.saetze).forEach(function (b) { if (b !== 'standard' && K.BLOECKE.indexOf(b) < 0) fehler.push('saetze.' + b + ': unbekannter Kostenblock'); });
      var st = S.saetze.standard || {};
      Object.keys(st).forEach(function (f) { if (K.SATZ_FELDER.indexOf(f) < 0) fehler.push('saetze.standard.' + f + ': unbekannter Satz'); });
      if (K.SATZ_FELDER.some(function (f) { return leer(st[f]); })) hinweise.push('saetze.standard: nicht alle sechs Sätze gesetzt (' + K.SATZ_FELDER.filter(function (f) { return leer(st[f]); }).join(', ') + ')');
    } else hinweise.push('saetze fehlt: Standardsätze der Gesellschaft');
    margenHinweise(S, hinweise);
    (Array.isArray(S.mietnebenkosten) ? S.mietnebenkosten : []).forEach(function (m, i) {
      if (!istObj(m) || leer(m.name)) fehler.push('mietnebenkosten[' + i + ']: Bezeichnung fehlt');
      else if (!zahl(m.satz) || m.satz < 0) fehler.push('mietnebenkosten[' + i + '] (' + m.name + '): Satz in €/m² und Monat fehlt');
    });
    (Array.isArray(S.spannen) ? S.spannen : []).forEach(function (p, i) {
      var n = 'spannen[' + i + ']' + (p && p.id ? ' (' + p.id + ')' : '');
      if (!istObj(p) || leer(p.id)) { fehler.push(n + ': Parameter fehlt'); return; }
      if (!zahl(p.lo) || !zahl(p.hi) || !(p.hi > p.lo)) fehler.push(n + ': untere Grenze muss kleiner als die obere sein');
    });
    (Array.isArray(S.historie) ? S.historie : []).forEach(function (h, i) {
      if (!istObj(h) || !istObj(h.kennzahlen)) fehler.push('historie[' + i + ']: Kennzahlen fehlen');
      else if (h.ergebnis !== undefined && ['gewonnen', 'verloren', 'offen', 'zurueckgezogen'].indexOf(h.ergebnis) < 0) fehler.push('historie[' + i + ']: Ergebnis „' + h.ergebnis + '“ unbekannt');
    });
    return { ok: !fehler.length, fehler: fehler, hinweise: hinweise };
  }

  // ───────────── Vorlage aus einem Projekt ─────────────
  function vorlage(P, meta) {
    meta = meta || {};
    var S = { format: FORMAT, formatVersion: FORMAT_VERSION, gesellschaft: { id: meta.id || '', name: meta.name || '' }, stand: meta.stand || '' };
    FELDER.forEach(function (f) { var v = hole(P, f.pfad); if (!leer(v)) setze(S, f.pfad, copy(v)); });
    S.mietnebenkosten = []; S.spannen = []; S.historie = [];
    return S;
  }

  // ───────────── Anwenden ─────────────
  function anwenden(P, S, o) {
    o = o || {};
    var pr = pruefe(S);
    if (!pr.ok) return { gesperrt: true, fehler: pr.fehler };
    var Q = copy(P), gesetzt = [], abweichend = [], hinweise = pr.hinweise.slice();
    FELDER.forEach(function (f) {
      var s = hole(S, f.pfad), p = hole(Q, f.pfad);
      if (leer(s)) return;
      if (f.art === 'objekt' && istObj(s)) {
        var ziel = istObj(p) ? p : {};
        Object.keys(s).forEach(function (k) {
          if (leer(ziel[k]) || o.ueberschreiben) { if (!gleich(ziel[k], s[k])) gesetzt.push(f.pfad + '.' + k); ziel[k] = copy(s[k]); }
          else if (!gleich(ziel[k], s[k])) abweichend.push({ pfad: f.pfad + '.' + k, label: f.label + ' ' + k, projekt: ziel[k], stamm: s[k] });
        });
        setze(Q, f.pfad, ziel);
        return;
      }
      if (leer(p) || o.ueberschreiben) { if (!gleich(p, s)) gesetzt.push(f.pfad); setze(Q, f.pfad, copy(s)); }
      else if (!gleich(p, s)) abweichend.push({ pfad: f.pfad, label: f.label, projekt: p, stamm: s });
    });
    // Spannen aus der Nachkalkulation: ergänzen, was das Projekt nicht selbst setzt
    var sp = Array.isArray(S.spannen) ? S.spannen : [];
    if (sp.length) {
      Q.risiko = istObj(Q.risiko) ? Q.risiko : {};
      var liste = Array.isArray(Q.risiko.parameter) ? Q.risiko.parameter : [], ids = liste.map(function (x) { return x && x.id; });
      sp.forEach(function (p) {
        if (ids.indexOf(p.id) >= 0) { hinweise.push('Spanne ' + p.id + ': im Projekt gesetzt, die Nachkalkulation der Stammdaten bleibt außen vor'); return; }
        var e = { id: p.id, lo: p.lo, hi: p.hi, quelle: 'nachkalkulation', stand: S.stand };
        ['modus', 'verteilung', 'begruendung'].forEach(function (k) { if (!leer(p[k])) e[k] = p[k]; });
        liste.push(e); gesetzt.push('risiko.parameter ' + p.id);
      });
      Q.risiko.parameter = liste;
    }
    Q.stammdatenStand = ((S.gesellschaft.name || S.gesellschaft.id) + ' ' + S.stand).trim();
    return { projekt: Q, gesetzt: gesetzt, abweichend: abweichend, hinweise: hinweise, stand: Q.stammdatenStand };
  }
  function abweichungen(P, S) {
    var out = [];
    FELDER.forEach(function (f) {
      var s = hole(S, f.pfad), p = hole(P, f.pfad);
      if (leer(s) || leer(p)) return;
      if (f.art === 'objekt' && istObj(s) && istObj(p)) Object.keys(s).forEach(function (k) { if (!leer(p[k]) && !gleich(p[k], s[k])) out.push({ pfad: f.pfad + '.' + k, label: f.label + ' ' + k, projekt: p[k], stamm: s[k] }); });
      else if (!gleich(p, s)) out.push({ pfad: f.pfad, label: f.label, projekt: p, stamm: s });
    });
    return out;
  }

  // ───────────── Mietnebenkosten ─────────────
  function mietnebenkosten(S) {
    var posten = (S && Array.isArray(S.mietnebenkosten) ? S.mietnebenkosten : []).filter(function (m) { return m && zahl(m.satz); });
    return { posten: posten, summe: Math.round(posten.reduce(function (a, m) { return a + m.satz; }, 0) * 1e6) / 1e6 };
  }
  function nebenkostenPosition(S, flaeche, o) {
    o = o || {};
    var m = mietnebenkosten(S);
    if (!m.posten.length) return null;
    return { id: o.id || 'mi-nebenkosten', block: 'miete', name: o.name || 'Mietnebenkosten (Referenzsatz ' + S.stand + ')', preisMonat: m.summe, menge: flaeche, inflation: true };
  }

  // ───────────── Historie und Richtwerte ─────────────
  // e = Ausgang des Angebots (P.ergebnis: status, wettbewerbspreis) und optional kunde
  function historieEintrag(stand, e) {
    e = e || {};
    var w = zahl(e.wettbewerbspreis) ? e.wettbewerbspreis : (zahl(e.wettbewerb) ? e.wettbewerb : null);
    return { titel: stand.titel || '', datum: stand.datum, kunde: e.kunde || '', ergebnis: e.status || e.ergebnis || 'offen', wettbewerb: w,
      pruefsumme: stand.pruefsumme, kennzahlen: { laufzeitumsatz: stand.kennzahlen.laufzeitumsatz, marge: stand.kennzahlen.marge, umlagenQuote: stand.kennzahlen.umlagenQuote,
        personalanteil: stand.kennzahlen.personalanteil, umsatzJeFte: stand.kennzahlen.umsatzJeFte, fte: stand.kennzahlen.fte } };
  }
  function richtwerte(R, S, o) {
    o = o || {};
    var h = (S && Array.isArray(S.historie) ? S.historie : []).filter(function (x) { return !o.nurGewonnen || x.ergebnis === 'gewonnen'; });
    return V.richtwerte(V.kennzahlen(R), h);
  }

  var API = { FORMAT: FORMAT, FORMAT_VERSION: FORMAT_VERSION, FELDER: FELDER, pruefe: pruefe, vorlage: vorlage, anwenden: anwenden, abweichungen: abweichungen,
    mietnebenkosten: mietnebenkosten, nebenkostenPosition: nebenkostenPosition, historieEintrag: historieEintrag, richtwerte: richtwerte };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PZKALKSTAMM = API;
})(typeof window !== 'undefined' ? window : this);
