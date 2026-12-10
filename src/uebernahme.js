/* Übernahme aus dem Prozesszeitentool (KONZEPT-RECHENKERN.md Abschnitt 7 und 10, ENTSCHEIDUNGEN Nr. 16).
 * Reine Funktionen ohne Oberfläche; Browser: window.PZKALKUE (lädt nach window.PZKALK und window.PZKALKV), Node: require.
 *
 * Eingabe ist das Ergebnis von PZUEB.uebergabe(M, R) im Prozessplaner (src/uebergabe.js), als JSON:
 *   { jahre, pbs: [{ id, name }], zeilen: [{ id, funktionId, funktion, kalkulation, schichtmodell, land, bereiche,
 *     koepfe, stunden, abdeckungsStunden, fteNetto, fteBrutto, zuschlagAnteil, anteile }], schichtmodelle, hinweise }
 *
 *   uebernimm(P, U, o) → { projekt, aenderungen, hinweise, zuordnung }    P bleibt unverändert
 *     o.lohngruppen = { Funktions-Id oder Name in der Kalkulation: Lohngruppe }   für neue Funktionen
 *     o.herkunft    = { Funktions-Id oder Name: 'eigen' | 'fremd' }, o.stundensaetze = { …: Satz des Dienstleisters }
 *     o.zuordnung   = { Zeilen-Id des Prozesszeitentools: Personal-Id in der Kalkulation }   bestehende Einträge verknüpfen
 *     o.verteilung  = 'vorschlag' (Standard: nur wo keine Verteilung von Hand besteht) | 'ersetzen' | 'keine'
 *
 * Je Zeile (Funktion × Schichtmodell, bei mehreren Ländern auch je Land) gibt es einen Eintrag in P.personal mit pzt = Zeilen-Id.
 * Das Prozesszeitentool ist führend für Brutto-FTE, Netto-FTE, Abdeckungsstunden (Einsatzstunden beim Fremdpersonal), den
 * gewichteten Schichtzuschlag je Jahr und die Bereiche. Was nur die Kalkulation kennt, bleibt: Lohngruppe, Zulage, Herkunft,
 * Stundensatz des Dienstleisters, Name. Einträge, die das Prozesszeitentool nicht mehr liefert, werden entfernt; Einträge ohne
 * Verknüpfung bleiben unberührt.
 * Aus den Stunden je Preisbaustein entsteht ein Vorschlag für die Verteilung: Treiber = Stunden je Einheit (Stunden über die
 * Laufzeit ÷ Abrechnungsmenge), ohne Mengen feste Anteile nach Stunden. Er ersetzt nur Verteilungen, die selbst aus dem
 * Prozesszeitentool stammen, nie eine von Hand.
 */
(function (root) {
  'use strict';
  var K = root.PZKALK || (typeof require !== 'undefined' ? require('./kalk-kern.js') : null);
  var V = root.PZKALKV || (typeof require !== 'undefined' ? require('./varianten.js') : null);
  var QUELLE = 'prozesszeitentool';

  function ok(v) { return typeof v === 'number' && isFinite(v); }
  function copy(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  function slug(s) { return String(s).toLowerCase().replace(/[äöüß]/g, function (c) { return { 'ä': 'ae', 'ö': 'oe', 'ü': 'ue', 'ß': 'ss' }[c]; }).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function jahresreihe(m, jahre) { var o = {}, n = 0; jahre.forEach(function (y) { if (m && ok(m[y])) { o[y] = m[y]; n++; } }); return n ? o : null; }
  function wahl(map, z) { if (!map) return undefined; return map[z.funktionId] !== undefined ? map[z.funktionId] : map[z.kalkulation]; }

  function uebernimm(P, U, o) {
    o = o || {};
    var N = copy(P), hinweise = [], zuordnung = [], jahreU = (U.jahre || []).map(Number), vtModus = o.verteilung || 'vorschlag';
    if (!U || !Array.isArray(U.zeilen)) return { projekt: N, aenderungen: [], hinweise: ['Keine Übergabe des Prozesszeitentools (zeilen fehlen)'], zuordnung: [] };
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
      var fb = jahresreihe(z.fteBrutto, jahreU), fn = jahresreihe(z.fteNetto, jahreU), st = jahresreihe(z.abdeckungsStunden, jahreU), zu = jahresreihe(z.zuschlagAnteil, jahreU);
      if (fb) f.fteBrutto = fb; else delete f.fteBrutto;
      if (fn) f.fteNetto = fn; else delete f.fteNetto;
      if (st) f.stunden = st; else delete f.stunden;
      if (zu) f.schichtzuschlag = zu; else delete f.schichtzuschlag;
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
    return { projekt: N, aenderungen: V.unterschiede(P, N), hinweise: hinweise, zuordnung: zuordnung };
  }

  var API = { uebernimm: uebernimm, QUELLE: QUELLE };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PZKALKUE = API;
})(typeof window !== 'undefined' ? window : this);
