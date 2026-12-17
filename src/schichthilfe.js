/* Hilfsrechnung Schichtplan: Einsatzstunden und gewichteter Schichtzuschlag einer Funktion aus Schichten (von, bis, Tage, Köpfe).
 * Rechnet mit dem Rechenbaustein des Prozesszeitentools (src/pzt/abdeckung.js, src/pzt/feiertage.js, unveränderte Kopien): Dieselbe
 * Besetzung ergibt denselben Zuschlag wie dort. Das Wochenraster mit halben Stunden gehört ins Prozesszeitentool; hier genügt eine Liste
 * von Schichten. Browser: window.PZKALKSCHICHT (nach window.PZABD und window.PZFT), Node: require.
 *
 *   tage(text)              Wochentage aus „Mo–Fr“, „So-Do“, „Mo, Mi, Fr“, „alle“ → [0 … 6] (0 = Montag) oder null
 *   uhrzeit(text)           „06:00“, „6:30“, „6“, „15,5“ → Stunden als Zahl oder null
 *   rechne(hr, o)           hr = { schichten: [{ name, von, bis, tage, koepfe }], feiertage: 'ruhe' | 'betrieb' }
 *                           o  = { jahre, land, region, zuschlagswerk, von, bis (Datum 'JJJJ-MM-TT', Teiljahre) }
 *                           → { fehler, hinweise, jahre: { j: { stunden, zuschlag, steuerfrei, betriebstage } }, wocheStunden }
 *                           stunden = Köpfe × Schichtstunden über das Jahr (ohne Feiertage, wenn an Feiertagen Ruhe ist);
 *                           zuschlag = Σ Zuschlagsstunden ÷ Σ Stunden (Anteil vom Grundlohn, nach Köpfen gewichtet), null ohne Zuschlagswerk;
 *                           steuerfrei = steuerfreier Teil nach § 3b EStG, nur für deutsche Zuschlagswerke, sonst null.
 *   VORLAGEN                Schichtpläne zum Einsetzen (eine, zwei, drei Schichten)
 * Eine Schicht mit bis ≤ von läuft über Mitternacht: Sie beginnt an den genannten Tagen und endet am Folgetag.
 */
(function (root) {
  'use strict';
  var ABD = root.PZABD || (typeof require !== 'undefined' ? require('./pzt/abdeckung.js') : null);
  var FT = root.PZFT || (typeof require !== 'undefined' ? require('./pzt/feiertage.js') : null);
  var TAGE = ['mo', 'di', 'mi', 'do', 'fr', 'sa', 'so'];

  function uhrzeit(v) {
    if (typeof v === 'number') return isFinite(v) && v >= 0 && v <= 24 ? v : null;
    var t = String(v === null || v === undefined ? '' : v).trim(), m = /^(\d{1,2})(?::(\d{2}))?$/.exec(t), x;
    if (m) x = +m[1] + (+(m[2] || 0)) / 60; else { x = parseFloat(t.replace(',', '.')); if (!/^\d+([.,]\d+)?$/.test(t)) x = NaN; }
    return isFinite(x) && x >= 0 && x <= 24 ? x : null;
  }
  function tage(text) {
    var t = String(text || '').toLowerCase().replace(/\s+/g, ' ').trim();
    if (!t) return null;
    if (/^(alle|täglich|taeglich|mo ?[-–] ?so)$/.test(t)) return [0, 1, 2, 3, 4, 5, 6];
    var out = [], ok = true;
    t.replace(/ bis /g, '-').split(/[,;/ ]+/).filter(Boolean).forEach(function (teil) {
      var m = /^([a-zä]{2})\.?(?:[-–]([a-zä]{2})\.?)?$/.exec(teil);
      if (!m) { ok = false; return; }
      var a = TAGE.indexOf(m[1]), b = m[2] ? TAGE.indexOf(m[2]) : a;
      if (a < 0 || b < 0) { ok = false; return; }
      for (var d = a, n = 0; n < 7; d = (d + 1) % 7, n++) { if (out.indexOf(d) < 0) out.push(d); if (d === b) break; }
    });
    return ok && out.length ? out.sort(function (x, y) { return x - y; }) : null;
  }
  // Regime des Prozesszeitentools für eine Schicht: Tagprofile je Wochentag, Nachtschicht über Mitternacht geteilt
  function regimeAus(s, feiertage) {
    var von = uhrzeit(s.von), bis = uhrzeit(s.bis), td = tage(s.tage), f = [[], [], [], [], [], [], []];
    td.forEach(function (d) {
      if (bis > von) f[d].push({ von: von, bis: bis, block: 's' });
      else { if (von < 24) f[d].push({ von: von, bis: 24, block: 's' }); if (bis > 0) f[(d + 1) % 7].push({ von: 0, bis: bis, block: 's' }); }
    });
    var rg = { id: 'hilfe', name: 'Hilfsrechnung', tage: {}, woche: { w: { name: 'Woche', tage: [] } }, jahr: { woche: 'w', kw: [] }, ausnahmen: { feiertag: feiertage === 'betrieb' ? 'betrieb' : 'ruhe', tage: [] } };
    f.forEach(function (x, d) {
      if (!x.length) { rg.woche.w.tage.push(null); return; }
      x.sort(function (a, b) { return a.von - b.von; });
      rg.tage['t' + d] = { name: TAGE[d], fenster: x }; rg.woche.w.tage.push('t' + d);
    });
    return rg;
  }
  function pruefe(hr) {
    var fehler = [];
    ((hr && hr.schichten) || []).forEach(function (s, i) {
      var n = 'Schicht ' + (i + 1) + (s.name ? ' (' + s.name + ')' : '');
      if (uhrzeit(s.von) === null) fehler.push(n + ': Beginn fehlt oder ist keine Uhrzeit (z. B. 06:00)');
      if (uhrzeit(s.bis) === null) fehler.push(n + ': Ende fehlt oder ist keine Uhrzeit (z. B. 14:30)');
      if (!tage(s.tage)) fehler.push(n + ': Tage nicht erkannt (z. B. Mo–Fr, So–Do, Mo, Mi, Fr)');
      if (!(typeof s.koepfe === 'number' && s.koepfe >= 0)) fehler.push(n + ': Köpfe fehlen');
    });
    return fehler;
  }
  function rechne(hr, o) {
    o = o || {};
    var schichten = (hr && hr.schichten) || [], fehler = pruefe(hr), hinweise = [], regel = o.zuschlagswerk || null, out = { fehler: fehler, hinweise: hinweise, jahre: {}, wocheStunden: 0 };
    if (!schichten.length) fehler.push('Noch keine Schicht eingetragen');
    if (!ABD || !FT) fehler.push('Rechenbaustein des Prozesszeitentools fehlt');
    if (fehler.length) return out;
    var land = String(o.land || '').toUpperCase(), opt = { land: land || undefined, region: o.region || undefined, von: o.von || undefined, bis: o.bis || undefined };
    if (!land) hinweise.push('Land fehlt: ohne Feiertage gerechnet (Rahmen › Kalender, Lohn & Schicht)');
    else if (FT.landKey && FT.landKey(land) === null) hinweise.push('Für das Land „' + land + '“ liegen keine Feiertage vor: ohne Feiertage gerechnet');
    if (!regel) hinweise.push('Kein Zuschlagswerk gewählt: Schichtzuschlag wird nicht berechnet (Rahmen › Kalender, Lohn & Schicht)');
    else if (land && String(regel.land || land).toUpperCase() !== 'DE') hinweise.push('Steuerfreier Teil nach § 3b EStG nur für deutsche Zuschlagswerke');
    var r = regel ? Object.assign({}, regel, { land: regel.land || land }) : null;
    var regs = schichten.map(function (s) { return { rg: regimeAus(s, hr.feiertage), k: s.koepfe }; });
    regs.forEach(function (x) { var rw = ABD.regelwoche(x.rg); out.wocheStunden += x.k * rw.stunden; });
    (o.jahre || []).forEach(function (j) {
      var j0 = +j, h = 0, aeq = 0, hz = 0, sf = 0, sfOk = !!r, bt = 0;
      regs.forEach(function (x) {
        if (!(x.k > 0)) return;
        var b = ABD.betrieb(x.rg, j0, opt); h += x.k * b.stunden; bt = Math.max(bt, b.betriebstage);
        if (r) {
          var z = ABD.zuschlagBerechnen(ABD.kategorieStunden(x.rg, j0, opt, r), r, { s: x.k }); aeq += z.aequivalent; hz += z.stunden;
          var s = ABD.zuschlagSteuerfrei(x.rg, j0, opt, r, { s: x.k }); if (s === null) sfOk = false; else sf += s;
        }
      });
      out.jahre[j] = { stunden: h, betriebstage: bt, zuschlag: r ? (hz > 0 ? aeq / hz : 0) : null, steuerfrei: r && sfOk ? (hz > 0 ? Math.min(sf, aeq) / hz : 0) : null };
    });
    return out;
  }
  var VORLAGEN = [
    { id: 's1', name: 'Eine Schicht Mo–Fr', schichten: [{ name: 'Früh', von: '06:00', bis: '14:00', tage: 'Mo–Fr', koepfe: 1 }] },
    { id: 's2', name: 'Zwei Schichten Mo–Fr', schichten: [{ name: 'Früh', von: '06:00', bis: '14:00', tage: 'Mo–Fr', koepfe: 1 }, { name: 'Spät', von: '14:00', bis: '22:00', tage: 'Mo–Fr', koepfe: 1 }] },
    { id: 's3', name: 'Drei Schichten Mo–Fr (Nacht So–Do)', schichten: [{ name: 'Früh', von: '06:00', bis: '14:00', tage: 'Mo–Fr', koepfe: 1 }, { name: 'Spät', von: '14:00', bis: '22:00', tage: 'Mo–Fr', koepfe: 1 }, { name: 'Nacht', von: '22:00', bis: '06:00', tage: 'So–Do', koepfe: 1 }] },
    { id: 's24', name: 'Drei Schichten Mo–So', schichten: [{ name: 'Früh', von: '06:00', bis: '14:00', tage: 'Mo–So', koepfe: 1 }, { name: 'Spät', von: '14:00', bis: '22:00', tage: 'Mo–So', koepfe: 1 }, { name: 'Nacht', von: '22:00', bis: '06:00', tage: 'Mo–So', koepfe: 1 }] }
  ];
  var API = { tage: tage, uhrzeit: uhrzeit, rechne: rechne, pruefe: pruefe, regimeAus: regimeAus, VORLAGEN: VORLAGEN,
    zuschlagswerke: function () { return ABD ? ABD.ZUSCHLAGSWERKE : {}; }, laender: function () { return FT && FT.laender ? FT.laender() : []; },
    regionen: function (l) { return (FT && FT.regionen && FT.regionen(l)) || {}; }, feiertageWerktage: function (l, r, j) { return FT ? FT.werktage(l, r, j) : null; },
    hatFeiertage: function (l) { return !!(FT && FT.landKey && FT.landKey(l)); } };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PZKALKSCHICHT = API;
})(typeof window !== 'undefined' ? window : this);
