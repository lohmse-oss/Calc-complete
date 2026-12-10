/* Übernahme aus dem Prozesszeitentool und dem Lagerplaner (KONZEPT-RECHENKERN.md Abschnitt 7 und 10, ENTSCHEIDUNGEN Nr. 16).
 * Reine Funktionen ohne Oberfläche; Browser: window.PZKALKUE (lädt nach window.PZKALK und window.PZKALKV), Node: require.
 *
 * Abgleich (beide Werkzeuge): Je übernommenem Eintrag hält abgleich.werte fest, was das Werkzeug für seine führenden Felder
 * zuletzt geliefert hat. Weicht der Wert in der Kalkulation davon ab, ist er übersteuert (Begründung in uebersteuert[Feld]).
 * Eine neue Übernahme überschreibt übersteuerte Werte nicht still: Sie bleiben und werden als Konflikt gemeldet, wenn das
 * Werkzeug inzwischen etwas anderes liefert. o.uebersteuerung = 'uebernehmen' nimmt alle Werte des Werkzeugs,
 * o.uebernehmen = ['Kennung.Feld', …] einzelne. uebersteuerungen(P) listet alle übersteuerten Werte.
 *   erkenne(x) → 'prozesszeitentool' | 'lagerplaner' | null    (Datei an Format bzw. Aufbau erkennen)
 *
 * Eingabe ist das Ergebnis von PZUEB.uebergabe(M, R) im Prozessplaner (src/uebergabe.js), als JSON:
 *   { jahre, pbs: [{ id, name }], zeilen: [{ id, funktionId, funktion, kalkulation, schichtmodell, land, bereiche,
 *     koepfe, stunden, abdeckungsStunden, fteNetto, fteBrutto, zuschlagAnteil, anteile }], schichtmodelle, hinweise }
 *
 *   uebernimm(P, U, o) → { projekt, aenderungen, hinweise, zuordnung, konflikte }    P bleibt unverändert
 *     o.lohngruppen = { Funktions-Id oder Name in der Kalkulation: Lohngruppe }   für neue Funktionen
 *     o.herkunft    = { Funktions-Id oder Name: 'eigen' | 'fremd' }, o.stundensaetze = { …: Satz des Dienstleisters }
 *     o.zuordnung   = { Zeilen-Id des Prozesszeitentools: Personal-Id in der Kalkulation }   bestehende Einträge verknüpfen
 *     o.verteilung  = 'vorschlag' (Standard: nur wo keine Verteilung von Hand besteht) | 'ersetzen' | 'keine'
 *     o.zeit, o.datei = Zeitpunkt und Dateiname der Übernahme (für quellen; ohne Angabe nicht vermerkt)
 *
 * Je Zeile (Funktion × Schichtmodell, bei mehreren Ländern auch je Land) gibt es einen Eintrag in P.personal mit pzt = Zeilen-Id.
 * Das Prozesszeitentool ist führend für Brutto-FTE, Netto-FTE, Abdeckungsstunden (Einsatzstunden beim Fremdpersonal), den
 * gewichteten Schichtzuschlag je Jahr und die Bereiche. Was nur die Kalkulation kennt, bleibt: Lohngruppe, Zulage, Herkunft,
 * Stundensatz des Dienstleisters, Name. Einträge, die das Prozesszeitentool nicht mehr liefert, werden entfernt; Einträge ohne
 * Verknüpfung bleiben unberührt.
 * Aus den Stunden je Preisbaustein entsteht ein Vorschlag für die Verteilung: Treiber = Stunden je Einheit (Stunden über die
 * Laufzeit ÷ Abrechnungsmenge), ohne Mengen feste Anteile nach Stunden. Er ersetzt nur Verteilungen, die selbst aus dem
 * Prozesszeitentool stammen, nie eine von Hand.
 *
 * Lagerplaner: Eingabe ist die Datei „JSON für die Kalkulation“ (src/js/10b-kalk-uebergabe.js im Lagerplaner, Format lp-uebergabe):
 *   { flaechen: [{ id, name, m2, mieteM2Monat }], investitionen: [{ id, name, menge, einheit, preis, kategorie }],
 *     ffz: [{ id, typ, name, anzahl, beschaffung: 'kauf' | 'miete' | 'leasing', laufzeitMonate }], summeInvestition, hinweise }
 *   uebernimmLager(P, U, o) → { projekt, aenderungen, hinweise, zuordnung, konflikte }    P bleibt unverändert
 *     o.zuordnung = { Kennung im Lagerplaner: Kennung in der Kalkulation }   bestehende Einträge verknüpfen
 *   Fläche → Monatsposition Miete: Menge = m², Preis je Monat = Miete je m² (führend nur, wenn der Lagerplaner eine Miete nennt).
 *   Stückliste → Investitionen mit Menge und Stückpreis (führend); Zuschläge (Montage, Rückbau, Preissteigerung,
 *   Projektnebenkosten) als eigene Investitionen. Abschreibung neuer Investitionen über die ganze Laufzeit, mit Zinsen.
 *   Flurförderzeuge: Kauf → Investition, Miete und Leasing → Leasingposition (Betrieb); führend ist die Anzahl, den Preis pflegt
 *   die Kalkulation. Was nur die Kalkulation kennt, bleibt: Name, Kategorie, Abschreibung, Restwert, Zinsen, Inflation, Vorlauf.
 *   Einträge, die der Lagerplaner nicht mehr liefert, werden entfernt; Einträge ohne Verknüpfung bleiben unberührt.
 */
(function (root) {
  'use strict';
  var K = root.PZKALK || (typeof require !== 'undefined' ? require('./kalk-kern.js') : null);
  var V = root.PZKALKV || (typeof require !== 'undefined' ? require('./varianten.js') : null);
  var QUELLE = 'prozesszeitentool', LP = 'lagerplaner';

  function ok(v) { return typeof v === 'number' && isFinite(v); }
  function copy(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  function slug(s) { return String(s).toLowerCase().replace(/[äöüß]/g, function (c) { return { 'ä': 'ae', 'ö': 'oe', 'ü': 'ue', 'ß': 'ss' }[c]; }).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function jahresreihe(m, jahre) { var o = {}, n = 0; jahre.forEach(function (y) { if (m && ok(m[y])) { o[y] = m[y]; n++; } }); return n ? o : null; }
  function wahl(map, z) { if (!map) return undefined; return map[z.funktionId] !== undefined ? map[z.funktionId] : map[z.kalkulation]; }
  function gleich(a, b) { return JSON.stringify(a === null ? undefined : a) === JSON.stringify(b === null ? undefined : b); }

  // ───────────── Abgleich ─────────────
  // e: Eintrag der Kalkulation, neu: { Feld: Wert des Werkzeugs } (undefined = liefert nichts), q: Protokoll { konflikte, hinweise }
  function abgleichen(e, neu, o, q) {
    var alt = e.abgleich && e.abgleich.werte, werte = {}, nimm = o.uebernehmen || [];
    Object.keys(neu).forEach(function (f) {
      var nv = neu[f] === null ? undefined : neu[f], snap = alt ? alt[f] : undefined;
      var ueber = !!alt && !gleich(e[f], snap);
      if (ueber && o.uebersteuerung !== 'uebernehmen' && nimm.indexOf(e.id + '.' + f) < 0) {
        if (!gleich(nv, snap)) {
          var k = { id: e.id, name: e.name || e.id, feld: f, kalkulation: copy(e[f]), vorher: copy(snap), jetzt: copy(nv), begruendung: (e.uebersteuert || {})[f] || '' };
          q.konflikte.push(k);
          q.hinweise.push((e.name || e.id) + ': ' + f + ' ist übersteuert und bleibt; das Werkzeug liefert jetzt ' + JSON.stringify(nv === undefined ? null : nv) + ' statt ' + JSON.stringify(snap === undefined ? null : snap));
        }
      } else {
        if (nv === undefined) delete e[f]; else e[f] = copy(nv);
        if (e.uebersteuert) delete e.uebersteuert[f];
      }
      if (nv !== undefined) werte[f] = copy(nv);
    });
    e.abgleich = { werte: werte };
    if (e.uebersteuert && !Object.keys(e.uebersteuert).length) delete e.uebersteuert;
  }
  // Alle übersteuerten Werte: [{ liste, id, name, feld, wert, geliefert, begruendung, quelle }]
  var FUEHREND = { personal: ['fteBrutto', 'fteNetto', 'stunden', 'schichtzuschlag'], capex: ['menge', 'preis'], positionen: ['menge', 'preisMonat'] };
  function uebersteuerungen(P) {
    var out = [];
    Object.keys(FUEHREND).forEach(function (l) {
      (P[l] || []).forEach(function (e) {
        var w = e.abgleich && e.abgleich.werte; if (!w) return;
        FUEHREND[l].forEach(function (f) {
          if (!(f in w) && e[f] === undefined) return;
          if (!(f in w) && !(e.pzt && l === 'personal')) return;   // Feld liefert das Werkzeug nicht: gehört der Kalkulation
          if (gleich(e[f], w[f])) return;
          out.push({ liste: l, id: e.id, name: e.name || e.id, feld: f, wert: copy(e[f]), geliefert: copy(w[f]), begruendung: (e.uebersteuert || {})[f] || '', quelle: e.pzt ? QUELLE : LP });
        });
      });
    });
    return out;
  }
  function vermerke(N, quelle, o, extra) {
    if (!o.zeit && !o.datei && !extra) return;
    N.quellen = N.quellen || {};
    var v = {}; if (o.zeit) v.uebernommen = o.zeit; if (o.datei) v.datei = o.datei;
    Object.keys(extra || {}).forEach(function (k) { if (extra[k] !== undefined && extra[k] !== '') v[k] = extra[k]; });
    N.quellen[quelle] = v;
  }
  function erkenne(x) {
    if (!x || typeof x !== 'object') return null;
    if (x.format === 'pzt-uebergabe' || (!x.format && Array.isArray(x.zeilen) && Array.isArray(x.jahre))) return QUELLE;
    if (x.format === 'lp-uebergabe' || (!x.format && (Array.isArray(x.flaechen) || Array.isArray(x.investitionen)))) return LP;
    return null;
  }

  function uebernimm(P, U, o) {
    o = o || {};
    var N = copy(P), hinweise = [], zuordnung = [], konflikte = [], q = { konflikte: konflikte, hinweise: hinweise }, vtModus = o.verteilung || 'vorschlag';
    if (!U || !Array.isArray(U.zeilen)) return { projekt: N, aenderungen: [], hinweise: ['Keine Übergabe des Prozesszeitentools (zeilen fehlen)'], zuordnung: [], konflikte: [] };
    var jahreU = (U.jahre || []).map(Number);
    N.personal = N.personal || []; N.verteilung = N.verteilung || {};
    (U.hinweise || []).forEach(function (h) { hinweise.push('Prozesszeitentool: ' + h); });

    // Jahre der Kalkulation ohne Werte aus dem Prozesszeitentool
    var Z = N.zeitraum || {}, jahreP = Z.sop && Z.eop ? K.zeitachse(Z.sop, Z.eop).jahre : jahreU;
    var fehlen = jahreP.filter(function (y) { return jahreU.indexOf(y) < 0; });
    if (fehlen.length) hinweise.push('Prozesszeitentool liefert keine Werte für ' + fehlen.join(', ') + ': es gilt der Wert des Vorjahres');

    // Preisbausteine des Prozesszeitentools den Preisbausteinen der Kalkulation zuordnen (Kennung, sonst Name)
    var pbMap = {}, pbNamen = {};
    (U.pbs || []).forEach(function (p) {
      pbNamen[p.id] = p.name || p.id;
      var q = (N.preise || []).filter(function (x) { return x.id === p.id; })[0] || (N.preise || []).filter(function (x) { return x.name && p.name && x.name.trim().toLowerCase() === p.name.trim().toLowerCase(); })[0];
      if (q) pbMap[p.id] = q.id;
    });

    var genutzt = {};
    U.zeilen.forEach(function (z) {
      if (!(z.fteBrutto && Object.keys(z.fteBrutto).some(function (y) { return ok(z.fteBrutto[y]) && z.fteBrutto[y] > 0; })) &&
          !(z.abdeckungsStunden && Object.keys(z.abdeckungsStunden).some(function (y) { return z.abdeckungsStunden[y] > 0; }))) return;
      var zielId = (o.zuordnung || {})[z.id], f = N.personal.filter(function (x) { return x.pzt === z.id || (zielId && x.id === zielId); })[0], neu = !f;
      if (neu) {
        var id = 'pzt-' + slug(z.funktionId + '-' + z.schichtmodell + (z.land ? '-' + z.land : '')), k = 2;
        while (N.personal.some(function (x) { return x.id === id; })) id = 'pzt-' + slug(z.funktionId + '-' + z.schichtmodell) + '-' + (k++);
        f = { id: id, name: z.kalkulation + (z.schichtmodell ? ' (' + z.schichtmodell + ')' : '') };
        var her = wahl(o.herkunft, z);
        if (her === 'fremd') {
          f.herkunft = 'fremd';
          var satz = wahl(o.stundensaetze, z);
          if (satz !== undefined) f.stundensatz = satz; else hinweise.push(f.name + ': Stundensatz des Dienstleisters fehlt');
        } else {
          var lg = wahl(o.lohngruppen, z);
          if (lg !== undefined) f.lg = lg; else hinweise.push(f.name + ': Lohngruppe fehlt (neu aus dem Prozesszeitentool)');
        }
        N.personal.push(f);
      }
      genutzt[f.id] = 1;
      f.pzt = z.id; f.quelleFte = QUELLE;
      f.funktionPzt = z.funktion; f.schichtmodellName = z.schichtmodell || ''; f.bereiche = (z.bereiche || []).slice();
      if (z.land) f.land = z.land;
      abgleichen(f, { fteBrutto: jahresreihe(z.fteBrutto, jahreU) || undefined, fteNetto: jahresreihe(z.fteNetto, jahreU) || undefined,
        stunden: jahresreihe(z.abdeckungsStunden, jahreU) || undefined, schichtzuschlag: jahresreihe(z.zuschlagAnteil, jahreU) || undefined }, o, q);
      if (f.schichtzuschlag && f.schichtmodell) hinweise.push(f.name + ': Schichtzuschlag kommt aus dem Prozesszeitentool, das Schichtmodell der Kalkulation gilt nur noch im Excel-Modus');
      zuordnung.push({ zeile: z.id, personal: f.id, name: f.name, neu: neu });

      // Vorschlag für die Verteilung aus den Stunden je Preisbaustein
      if (vtModus === 'keine' || !z.anteile || !Object.keys(z.anteile).length) return;
      var alt = N.verteilung[f.id];
      if (alt && alt.quelle !== QUELLE && vtModus !== 'ersetzen') { hinweise.push(f.name + ': Verteilung von Hand bleibt; der Vorschlag aus dem Prozesszeitentool wird nicht übernommen'); return; }
      var h = {}, hGes = 0, ohne = {};
      jahreU.forEach(function (y) {
        var a = z.anteile[y]; if (!a) return;
        Object.keys(a).forEach(function (p) {
          var stunden = a[p] * (ok((z.stunden || {})[y]) ? z.stunden[y] : 0);
          if (!pbMap[p]) { ohne[p] = 1; return; }
          h[pbMap[p]] = (h[pbMap[p]] || 0) + stunden; hGes += stunden;
        });
      });
      Object.keys(ohne).forEach(function (p) { hinweise.push(f.name + ': Preisbaustein ' + pbNamen[p] + ' aus dem Prozesszeitentool fehlt in der Kalkulation; seine Stunden bleiben unverteilt'); });
      if (!(hGes > 0)) return;
      var tr = {}, mitMenge = true;
      Object.keys(h).forEach(function (pb) {
        var q = (N.preise || []).filter(function (x) { return x.id === pb; })[0], m = 0;
        jahreU.forEach(function (y) { var v = q && q.mengen ? q.mengen[y] : undefined; if (ok(v)) m += v; });
        if (m > 0) tr[pb] = h[pb] / m; else mitMenge = false;
      });
      var v = { quelle: QUELLE };
      if (mitMenge) v.treiber = tr;
      else { v.anteile = {}; Object.keys(h).forEach(function (pb) { v.anteile[pb] = h[pb] / hGes; }); hinweise.push(f.name + ': Preisbausteine ohne Mengen, Verteilung nach Stundenanteil statt Treiber'); }
      if (alt) ['mindest', 'stufe', 'korrektur'].forEach(function (k2) { if (alt[k2] !== undefined) v[k2] = alt[k2]; });
      N.verteilung[f.id] = v;
    });

    // Einträge, die das Prozesszeitentool nicht mehr liefert
    N.personal = N.personal.filter(function (f) {
      if (!f.pzt || genutzt[f.id]) return true;
      hinweise.push(f.name + ': kommt nicht mehr aus dem Prozesszeitentool und wurde entfernt');
      if (N.verteilung[f.id]) delete N.verteilung[f.id];
      return false;
    });
    vermerke(N, QUELLE, o);
    return { projekt: N, aenderungen: V.unterschiede(P, N), hinweise: hinweise, zuordnung: zuordnung, konflikte: konflikte };
  }

  // ───────────── Lagerplaner ─────────────
  function uebernimmLager(P, U, o) {
    o = o || {};
    var N = copy(P), hinweise = [], zuordnung = [], konflikte = [], q = { konflikte: konflikte, hinweise: hinweise };
    if (!U || !(Array.isArray(U.flaechen) || Array.isArray(U.investitionen) || Array.isArray(U.ffz)))
      return { projekt: N, aenderungen: [], hinweise: ['Keine Übergabe des Lagerplaners (flaechen, investitionen, ffz fehlen)'], zuordnung: [], konflikte: [] };
    N.capex = N.capex || []; N.positionen = N.positionen || [];
    (U.hinweise || []).forEach(function (h) { hinweise.push('Lagerplaner: ' + h); });
    var Z = N.zeitraum || {}, ach = Z.sop && Z.eop ? K.zeitachse(Z.sop, Z.eop) : null, jahre = ach ? ach.jahre : [];
    var laufzeit = ach ? ach.jahre.reduce(function (s, j) { return s + ach.monate[j]; }, 0) : 0;
    if (U.projekt && Z.sop && U.projekt.sop && (U.projekt.sop !== Z.sop || U.projekt.eop !== Z.eop))
      hinweise.push('Lagerplaner plant mit ' + U.projekt.sop + ' bis ' + U.projekt.eop + ', die Kalkulation mit ' + Z.sop + ' bis ' + Z.eop);
    var genutzt = {}, neuOhneVt = [];
    // liste: 'capex' | 'positionen'; vorlage: neuer Eintrag ohne führende Felder; fuehrend: { Feld: Wert }
    function eintrag(lpId, liste, vorlage, fuehrend) {
      var ziel = (o.zuordnung || {})[lpId], e = null, wo = null;
      ['capex', 'positionen'].forEach(function (l) { N[l].forEach(function (x) { if (!e && (x.lp === lpId || (ziel && x.id === ziel))) { e = x; wo = l; } }); });
      if (e && wo !== liste) {   // z. B. Kauf statt Leasing: der Eintrag wechselt die Liste
        hinweise.push((e.name || e.id) + ': Beschaffung geändert, als ' + (liste === 'capex' ? 'Investition' : 'Leasingposition') + ' neu angelegt; Preis prüfen');
        N[wo] = N[wo].filter(function (x) { return x !== e; }); delete (N.verteilung || {})[e.id]; e = null;
      }
      var neu = !e;
      if (neu) {
        var id = 'lp-' + slug(lpId), k = 2;
        while (['personal', 'overhead', 'capex', 'positionen'].some(function (l) { return (N[l] || []).some(function (x) { return x.id === id; }); })) id = 'lp-' + slug(lpId) + '-' + (k++);
        e = { id: id }; Object.keys(vorlage).forEach(function (f) { if (vorlage[f] !== undefined) e[f] = vorlage[f]; });
        N[liste].push(e); neuOhneVt.push(e);
      }
      e.lp = lpId; genutzt[e.id] = 1;
      abgleichen(e, fuehrend, o, q);
      zuordnung.push({ lp: lpId, liste: liste, id: e.id, name: e.name || e.id, neu: neu });
      return e;
    }
    function zahlOk(v) { return ok(v) && v > 0; }
    (U.flaechen || []).forEach(function (fl) {
      if (!zahlOk(fl.m2)) return;
      var f = { menge: fl.m2 };
      if (zahlOk(fl.mieteM2Monat)) f.preisMonat = fl.mieteM2Monat;
      var e = eintrag(fl.id, 'positionen', { name: fl.name || fl.id, block: 'miete' }, f);
      if (!zahlOk(e.preisMonat)) hinweise.push((e.name || e.id) + ': Miete je m² und Monat fehlt (im Lagerplaner oder hier pflegen)');
    });
    var j0 = jahre[0], j1 = jahre[jahre.length - 1];
    (U.investitionen || []).forEach(function (x) {
      if (!zahlOk(x.menge)) return;
      var e = eintrag(x.id, 'capex', { name: x.name || x.id, kategorie: x.kategorie || 'Regale & Lagertechnik', vonJahr: j0, bisJahr: j1, zinsen: true }, { menge: x.menge, preis: ok(x.preis) ? x.preis : undefined });
      if (!zahlOk(e.preis)) hinweise.push((e.name || e.id) + ': Stückpreis fehlt');
    });
    (U.ffz || []).forEach(function (f) {
      if (!zahlOk(f.anzahl)) return;
      var kauf = (f.beschaffung || 'kauf') === 'kauf', e;
      if (kauf) {
        e = eintrag(f.id, 'capex', { name: f.name || f.id, kategorie: 'FFZ & Fahrzeuge', vonJahr: j0, bisJahr: j1, zinsen: true }, { menge: f.anzahl });
        if (!zahlOk(e.preis)) hinweise.push((e.name || e.id) + ': Kaufpreis je Fahrzeug fehlt (den Preis pflegt die Kalkulation)');
      } else {
        e = eintrag(f.id, 'positionen', { name: f.name || f.id, block: 'opex', art: 'leasing' }, { menge: f.anzahl });
        if (!zahlOk(e.preisMonat)) hinweise.push((e.name || e.id) + ': ' + (f.beschaffung === 'miete' ? 'Miete' : 'Leasingrate') + ' je Fahrzeug und Monat fehlt (den Preis pflegt die Kalkulation)');
        if (zahlOk(f.laufzeitMonate) && laufzeit && f.laufzeitMonate < laufzeit - 0.5) hinweise.push((e.name || e.id) + ': Vertragslaufzeit ' + f.laufzeitMonate + ' Monate ist kürzer als die Laufzeit des Angebots (' + Math.round(laufzeit) + ' Monate)');
      }
    });
    // Einträge, die der Lagerplaner nicht mehr liefert
    ['capex', 'positionen'].forEach(function (l) {
      N[l] = N[l].filter(function (e) {
        if (!e.lp || genutzt[e.id]) return true;
        hinweise.push((e.name || e.id) + ': kommt nicht mehr aus dem Lagerplaner und wurde entfernt');
        if (N.verteilung && N.verteilung[e.id]) delete N.verteilung[e.id];
        return false;
      });
    });
    if (neuOhneVt.length) hinweise.push(neuOhneVt.length + ' neue Kostenposition' + (neuOhneVt.length > 1 ? 'en' : '') + ' aus dem Lagerplaner ohne Verteilung: in der Verteilung den Preisbausteinen zuordnen');
    vermerke(N, LP, o, { erstellt: U.erstellt, preisstand: U.preisstand && U.preisstand.datum });
    return { projekt: N, aenderungen: V.unterschiede(P, N), hinweise: hinweise, zuordnung: zuordnung, konflikte: konflikte };
  }

  var API = { uebernimm: uebernimm, uebernimmLager: uebernimmLager, uebersteuerungen: uebersteuerungen, erkenne: erkenne, FUEHREND: FUEHREND, QUELLE: QUELLE, LP: LP };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PZKALKUE = API;
})(typeof window !== 'undefined' ? window : this);
