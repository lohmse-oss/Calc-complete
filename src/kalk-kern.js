/* Rechenkern der Kalkulation (Prototyp Phase 0). Reine Funktionen ohne Oberfläche; Browser: window.PZKALK, Node: require.
 * Bildet die Rechenlogik der Excel-Vorlage LOG_KALKULATIONSTOOL V6.1 fachlich nach, nicht zellweise.
 * Spezifikation und Abweichungen zur Excel-Mappe: docs/KONZEPT-RECHENKERN.md
 *
 *   rechne(P, o)        P = Projekt der Kalkulation (Aufbau siehe Konzept, Abschnitt 3), o = { excel: true } bildet bekannte Excel-Eigenheiten nach
 *                       → { jahre, monate, kalender, schicht, personal, overhead, capex, positionen, bloecke, gv, verteilung, preise, hinweise }
 *   zeitachse(sop, eop) Projektjahre und Monate je Jahr (wie MGMT Zeile 40/42)
 *   schichtmodell(m, zonenSaetze, o)   Kennzahlen eines Schichtmodells aus der Belegung 7 Tage × 24 Stunden
 *   zuschlag(kosten, s) Preisbildung im Hundert: Umsatz = Kosten / (1 − Gewinn − Risiko − Umlagen), Verhandlung = Umsatz / (1 − v) − Umsatz
 *
 * Alle Beträge in Euro je Projektjahr (Teiljahre anteilig nach Monaten). Kein Runden im Kern; gerundet wird nur in der Anzeige.
 */
(function (root) {
  'use strict';

  var BLOECKE = ['personal', 'capex', 'opex', 'fremd', 'miete', 'sopro', 'implementierung'];
  var SATZ_FELDER = ['gewinn', 'risiko', 'hv', 'bu', 'nl', 'verhandlung'];

  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : (d === undefined ? 0 : d); }
  function sum(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s; }
  function jahresWert(m, j, d) { if (m === null || m === undefined) return d; if (typeof m === 'number') return m; return m[j] !== undefined ? m[j] : d; }
  function istSchaltjahr(j) { return (j % 4 === 0 && j % 100 !== 0) || j % 400 === 0; }
  function tageImJahr(j) { return istSchaltjahr(j) ? 366 : 365; }
  function datum(s) { var p = String(s).slice(0, 10).split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); }
  function tageZwischen(a, b) { return Math.round((b - a) / 864e5); }
  function rundeAb(v, d) { var f = Math.pow(10, d); return Math.floor(v * f + 1e-9) / f; }
  function rundeAuf(v, d) { var f = Math.pow(10, d); return Math.ceil(v * f - 1e-9) / f; }

  // Wochenendtage eines Jahres (Samstage + Sonntage), statt der Stammdatentabelle DB!AA8
  function wochenendtage(j) {
    var n = 0, d = new Date(Date.UTC(j, 0, 1));
    while (d.getUTCFullYear() === j) { var w = d.getUTCDay(); if (w === 0 || w === 6) n++; d.setUTCDate(d.getUTCDate() + 1); }
    return n;
  }

  // Projektjahre und Monate je Jahr. Wie MGMT!E42: erstes Jahr auf eine Nachkommastelle abgerundet, letztes aufgerundet
  function zeitachse(sop, eop) {
    var a = datum(sop), e = datum(eop), j0 = a.getUTCFullYear(), j1 = e.getUTCFullYear(), jahre = [], monate = {};
    for (var j = j0; j <= j1; j++) {
      jahre.push(j);
      var von = j === j0 ? a : new Date(Date.UTC(j, 0, 1)), bis = j === j1 ? e : new Date(Date.UTC(j, 11, 31));
      var m = (tageZwischen(von, bis) + 1) / tageImJahr(j) * 12;
      monate[j] = j === j0 ? rundeAb(m, 1) : (j === j1 ? rundeAuf(m, 1) : 12);
    }
    return { jahre: jahre, monate: monate, laufzeitMonate: sum(jahre.map(function (x) { return monate[x]; })) };
  }

  // Preisbildung im Hundert (alle Blätter der Mappe rechnen so)
  function zuschlag(kosten, s) {
    var g = num(s.gewinn), r = num(s.risiko), u = num(s.hv) + num(s.bu) + num(s.nl), v = num(s.verhandlung);
    var basis = kosten / (1 - g - r - u);
    return { kosten: kosten, gewinn: basis * g, risiko: basis * r, umlagen: basis * u, umsatzOhneV: basis, verhandlung: basis / (1 - v) - basis, umsatzMitV: basis / (1 - v) };
  }
  function saetze(P, block) {
    var st = (P.saetze || {}).standard || {}, ab = (P.saetze || {})[block] || {}, s = {};
    SATZ_FELDER.forEach(function (f) { s[f] = ab[f] !== undefined ? ab[f] : num(st[f]); });
    return s;
  }

  // Kalender je Jahr: Anwesenheit, produktive Stunden, Quote der bezahlten Abwesenheit (FTE_PROD K8–K23)
  function kalender(P, jahre) {
    var k = P.kalender || {}, out = {};
    jahre.forEach(function (j) {
      var tage = tageImJahr(j), we = wochenendtage(j), ft = num(jahresWert(k.feiertage, j, 0));
      var u = num(k.urlaub, 30), f = num(k.freistellung, 0), kr = num(k.krankheit, 10), hTag = num(k.stundenTag, 8);
      var anw = tage - we - ft - u - f - kr;
      out[j] = { tage: tage, wochenende: we, feiertage: ft, anwesenheit: anw, prodStunden: anw * hTag, quoteBezahlteAbwesenheit: (ft + u + f + kr) / anw };
    });
    return out;
  }

  // Schichtmodell aus der Belegung (7 Tage × 24 Stunden, Werte 0/1 oder Anteile) und Zuschlagszonen (SZ-Blatt)
  function schichtmodell(m, zonen, o) {
    o = o || {};
    var az = num(o.azSchicht, 8), kundenAT = num(o.kundenAT, 250), stdTag = [], schTag = [], h = 0, jeZone = {};
    for (var d = 0; d < 7; d++) {
      var s = 0;
      for (var t = 0; t < 24; t++) {
        var b = num(m.belegung[d][t]); s += b;
        var z = zonen && zonen.zonen ? zonen.zonen[d][t] : null;
        if (z) jeZone[z] = (jeZone[z] || 0) + b;
      }
      stdTag.push(s); schTag.push(Math.round(s / az)); h += s;
    }
    var aktiveTage = stdTag.filter(function (x) { return x > 0; }).length;
    var schWoche = sum(schTag), schProTag = aktiveTage ? Math.ceil(schWoche / aktiveTage) : 0;
    var hSchicht = schWoche ? h / schWoche : 0, azWoche = schProTag ? hSchicht * schWoche / schProTag : 0;
    // Excel: die Wochen aller Modelle aus den Betriebstagen von Modell 1 (SZ!AO39 verweist auf L31:R31)
    var tageFuerWochen = o.excelTageModell1 !== undefined ? o.excelTageModell1 : aktiveTage;
    var wochen = m.wochenKorrektur ? m.wochenKorrektur : (tageFuerWochen ? kundenAT / tageFuerWochen : 0);
    var leistung = wochen * azWoche, zuschl = 0;
    Object.keys(jeZone).forEach(function (z) { zuschl += num((zonen.zuschlaege || {})[z]) * (h ? jeZone[z] / h : 0); });
    return { name: m.name, stundenWoche: h, schichtenWoche: schWoche, schichtenTag: schProTag, stundenSchicht: hSchicht, azWoche: azWoche,
      aktiveTage: aktiveTage, wochen: wochen, leistungsstunden: leistung, zuschlag: zuschl, warnung: wochen < 48 && !m.wochenKorrektur ? 'Arbeitswochen unter 48: Korrektur eintragen' : '' };
  }
  function bruttofaktor(sm, verfuegbar) { return verfuegbar ? sm.leistungsstunden / verfuegbar - 1 : 0; }

  // Direktes Personal (FTE_PROD): Stundenlohnkette und Jahreskosten je Funktion
  function personal(P, ach, kal, schicht, o) {
    var L = P.lohn || {}, j0 = ach.jahre[0], prodMax = Math.max.apply(null, ach.jahre.map(function (j) { return kal[j].prodStunden; }));
    return (P.personal || []).map(function (f) {
      var sm = schicht[f.schichtmodell], zeilen = {}, grund = null, kosten = {};
      ach.jahre.forEach(function (j, i) {
        var tarif = num(jahresWert((L.tarif || {})[f.lg], j0, 0));
        grund = i === 0 ? tarif + num(f.zulage) : grund * (1 + num(jahresWert((L.steigerung || {})[f.lg], j, num(L.steigerungStandard))));
        var soz = grund * kal[j].quoteBezahlteAbwesenheit, praem = grund * num(L.praemien), sz = grund * (sm ? sm.zuschlag : 0);
        var prod = grund + soz + praem + sz, ag = prod * (1 + num(L.svAG)) + grund * num(L.lohnnebengemeinkosten);
        var verf = o.excel ? prodMax : kal[j].prodStunden;
        var bf = sm ? bruttofaktor(sm, verf) : 0, netto = num(jahresWert(f.fteNetto, j, i ? zeilen[ach.jahre[i - 1]].fteNetto : 0));
        var brutto = netto * (1 + bf), k = ag * kal[j].prodStunden * brutto * ach.monate[j] / 12;
        zeilen[j] = { grundlohn: grund, sozialloehne: soz, praemien: praem, schichtzuschlag: sz, produktivlohn: prod, agLohnStunde: ag, bruttofaktor: bf, fteNetto: netto, fteBrutto: brutto, kosten: k };
        kosten[j] = k;
      });
      return { id: f.id, name: f.name, block: 'personal', jahre: zeilen, kosten: kosten };
    });
  }

  // Indirektes Personal (FTE_OH): Jahresgehalt × (1 + Zuschlag) × (1 + SV-AG), jährliche Steigerung
  function overhead(P, ach) {
    var L = P.lohn || {};
    return (P.overhead || []).map(function (f) {
      var kosten = {}, geh = null;
      ach.jahre.forEach(function (j, i) {
        geh = i === 0 ? num(f.jahresgehalt) : geh * (1 + num(L.steigerungOverhead));
        kosten[j] = geh * (1 + num(f.zuschlag)) * (1 + num(L.svAG)) * num(jahresWert(f.fte, j, 0)) * ach.monate[j] / 12;
      });
      return { id: f.id, name: f.name, block: 'personal', kosten: kosten };
    });
  }

  function pmt(r, n, pv) { return r ? pv * r / (1 - Math.pow(1 + r, -n)) : pv / n; }

  // Investitionen (CAPEX): monatliche Umlage über den Abschreibungszeitraum, Zinsen, ROCE, Wartung, Restwert
  function capex(P, ach) {
    var K = P.kapital || {};
    return (P.capex || []).map(function (c) {
      var wert = num(c.preis) * num(c.menge, 1), monAbschr = 0;
      ach.jahre.forEach(function (j) { if (j >= c.vonJahr && j <= c.bisJahr) monAbschr += ach.monate[j]; });
      var umlage = monAbschr ? wert / monAbschr : 0, rw = num(c.restwert), out = { id: c.id, name: c.name, block: 'capex', wert: wert, monate: monAbschr, jahre: {}, kosten: {}, zinsen: {}, restwert: {}, kostenMgmt: {} };
      ach.jahre.forEach(function (j) {
        var m = j >= c.vonJahr && j <= c.bisJahr ? ach.monate[j] : 0, afa = umlage * m;
        var zins = c.zinsen && afa ? pmt(num(K.zins) / 12, monAbschr, wert) * m - afa : 0;
        var roce = c.zinsen ? afa * num(K.roce) : 0, wart = afa * num(K.wartung), rwAnteil = monAbschr ? rw / monAbschr * m : 0;
        out.jahre[j] = { afa: afa, roce: roce, wartung: wart, zinsen: zins, restwert: rwAnteil };
        out.kosten[j] = afa + roce + wart - rwAnteil;          // preisrelevant (CAPEX!CE)
        out.kostenMgmt[j] = afa + roce + wart;                 // MGMT Zeile 52, ohne Abzug des Restwerts
        out.zinsen[j] = zins; out.restwert[j] = rwAnteil;
      });
      return out;
    });
  }

  // Monatspositionen (OPEX Leasing/Verbräuche, FREMD, MIETE): Preis je Monat × Menge × Monate, Inflation ab dem zweiten Jahr
  function positionen(P, ach) {
    var infl = (P.kalender || {}).inflation;
    return (P.positionen || []).map(function (p) {
      var kosten = {}, preis = null;
      ach.jahre.forEach(function (j, i) {
        preis = i === 0 ? num(p.preisMonat) : (p.inflation ? preis * (1 + num(jahresWert(infl, j, 0))) : preis);
        kosten[j] = preis * num(jahresWert(p.menge, j, 1)) * ach.monate[j];
      });
      return { id: p.id, name: p.name, block: p.block, kosten: kosten };
    });
  }

  // Implementierung (IMP_*): Miete, Leasing und Verbräuche laufen in der Projektierungsphase schon vor SOP an,
  // dazu Implementierungsteams (Mann-Wochen × Wochenstunden × Stundensatz). Umlage auf Jahr 1 oder anteilig über die Laufzeit
  function implementierung(P, ach, pos) {
    var I = P.implementierung || {}, mon = num(I.monate), summe = {}, posten = [];
    (P.positionen || []).forEach(function (p) {
      if (!mon || (p.block !== 'miete' && p.block !== 'opex')) return;
      posten.push({ name: p.name, kosten: num(p.preisMonat) * num(jahresWert(p.menge, ach.jahre[0], 1)) * mon });
    });
    (I.team || []).forEach(function (t) { posten.push({ name: t.name, kosten: num(t.mannwochen) * num(t.wochenstunden, 40) * num(t.stundensatz) }); });
    var gesamt = sum(posten.map(function (x) { return x.kosten; }));
    ach.jahre.forEach(function (j, i) { summe[j] = I.umlage === 'laufzeit' ? gesamt * ach.monate[j] / ach.laufzeitMonate : (i === 0 ? gesamt : 0); });
    return gesamt ? [{ id: 'implementierung', name: 'Implementierung', block: 'implementierung', posten: posten, kosten: summe }] : [];
  }

  function rechne(P, o) {
    o = o || {};
    var ach = zeitachse(P.zeitraum.sop, P.zeitraum.eop), kal = kalender(P, ach.jahre), hinweise = [];
    var k = P.kalender || {}, zon = P.schichtzonen || {}, schicht = {}, sms = P.schichtmodelle || [];
    var tage1 = null;
    sms.forEach(function (m, i) {
      var opt = { azSchicht: k.azSchicht, kundenAT: k.kundenAT };
      if (o.excel && i > 0 && tage1 !== null) opt.excelTageModell1 = tage1;
      var r = schichtmodell(m, zon, opt); if (i === 0) tage1 = r.aktiveTage;
      schicht[m.id] = r; if (r.warnung) hinweise.push('Schichtmodell ' + m.name + ': ' + r.warnung);
    });
    if (!num(jahresWert(k.feiertage, ach.jahre[0], 0))) hinweise.push('Keine Feiertage hinterlegt: Bundesland/Land fehlt, die Anwesenheit ist zu hoch');
    var pers = personal(P, ach, kal, schicht, o), oh = overhead(P, ach), cx = capex(P, ach), pos = positionen(P, ach), imp = implementierung(P, ach);
    var alle = [].concat(pers, oh, cx, pos, imp);

    // Zuschläge je Position und Block (Preisbildung)
    var bloecke = {};
    BLOECKE.forEach(function (b) { bloecke[b] = {}; ach.jahre.forEach(function (j) { bloecke[b][j] = zuschlag(0, saetze(P, b)); }); });
    alle.forEach(function (x) {
      var s = saetze(P, x.block); x.preis = {};
      ach.jahre.forEach(function (j) {
        var z = zuschlag(x.kosten[j], s); x.preis[j] = z;
        var B = bloecke[x.block][j]; Object.keys(z).forEach(function (f) { B[f] += z[f]; });
      });
    });

    // Gewinn- und Verlustrechnung wie MGMT: Kosten enthalten CAPEX ohne Restwertabzug und die kalkulatorischen Zinsen
    var gv = {};
    ach.jahre.forEach(function (j) {
      var g = { kosten: 0, gewinn: 0, risiko: 0, umlagen: 0, verhandlung: 0, zinsen: 0, restwert: 0 };
      BLOECKE.forEach(function (b) { var B = bloecke[b][j]; g.kosten += B.kosten; g.gewinn += B.gewinn; g.risiko += B.risiko; g.umlagen += B.umlagen; g.verhandlung += B.verhandlung; });
      cx.forEach(function (c) { g.zinsen += c.zinsen[j]; g.restwert += c.restwert[j]; });
      g.umsatzPreise = g.kosten + g.gewinn + g.risiko + g.umlagen + g.verhandlung;   // was über Preise verteilt wird (CBD)
      g.kostenMgmt = g.kosten + g.restwert + g.zinsen;
      g.umsatzOhneV = g.kostenMgmt + g.gewinn + g.risiko + g.umlagen;                // MGMT Zeile 100
      g.umsatzMitV = g.umsatzOhneV + g.verhandlung;                                  // MGMT Zeile 101
      gv[j] = g;
    });
    var abw = sum(ach.jahre.map(function (j) { return gv[j].umsatzMitV - gv[j].umsatzPreise; }));
    if (Math.abs(abw) > 0.5) hinweise.push('Umsatz der Übersicht liegt ' + abw.toFixed(2) + ' € über der Summe der Preise (kalkulatorische Zinsen und Restwert werden nicht über Preise verteilt)');

    // Verteilung auf Preisbausteine (CBD) und Preise (PREISE): Umsatz mit Verhandlung über die Laufzeit, fix/variabel
    var pb = {}, verteilung = P.verteilung || {};
    (P.preise || []).forEach(function (p) { pb[p.id] = { id: p.id, name: p.name, fix: 0, variabel: 0, menge: sum(ach.jahre.map(function (j) { return num(jahresWert(p.mengen, j, 0)); })) }; });
    alle.forEach(function (x) {
      var v = verteilung[x.id]; if (!v) return;
      var u = sum(ach.jahre.map(function (j) { return x.preis[j].umsatzMitV; })), anteilSumme = 0;
      Object.keys(v.anteile || {}).forEach(function (id) {
        if (!pb[id]) return; anteilSumme += v.anteile[id];
        pb[id].fix += u * num(v.fix) * v.anteile[id]; pb[id].variabel += u * (1 - num(v.fix)) * v.anteile[id];
      });
      if (Math.abs(anteilSumme - 1) > 1e-6) hinweise.push('Verteilung von ' + x.name + ' ergibt ' + (anteilSumme * 100).toFixed(1) + ' % statt 100 %');
    });
    alle.forEach(function (x) { if (!verteilung[x.id] && sum(ach.jahre.map(function (j) { return x.kosten[j]; }))) hinweise.push(x.name + ' ist keinem Preisbaustein zugeordnet: der Umsatz fehlt in den Preisen'); });
    var preise = Object.keys(pb).map(function (id) {
      var p = pb[id], u = p.fix + p.variabel;
      return { id: id, name: p.name, umsatz: u, menge: p.menge, preis: p.menge ? u / p.menge : null, preisFix: p.menge ? p.fix / p.menge : null, preisVariabel: p.menge ? p.variabel / p.menge : null };
    });
    return { jahre: ach.jahre, monate: ach.monate, laufzeitMonate: ach.laufzeitMonate, kalender: kal, schicht: schicht, personal: pers, overhead: oh, capex: cx, positionen: pos, implementierung: imp, bloecke: bloecke, gv: gv, preise: preise, hinweise: hinweise };
  }

  var API = { rechne: rechne, zeitachse: zeitachse, schichtmodell: schichtmodell, zuschlag: zuschlag, wochenendtage: wochenendtage, BLOECKE: BLOECKE };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PZKALK = API;
})(typeof window !== 'undefined' ? window : this);
