/* Abdeckungsplanung: Leistungsbedarf → Positionen → Netto-FTE → Brutto-FTE. Reine Rechenschicht, Browser: window.PZABD; Node: require.
 * Eigenständig: keine Abhängigkeit zu calc.js (nur zu feiertage.js). Konzept: docs/KONZEPT-ABDECKUNG.md.
 *
 * Betriebsregime in drei Ebenen:
 *   A Tag     tage[id] = { name, fenster: [{ von, bis, block }] }      Einsatzzeiten innerhalb eines Kalendertags (0 bis 24 h, Zeiten als Zahl oder „06:00“)
 *   B Woche   woche[id] = { name, tage: [Tagprofil × 7] }               Montag bis Sonntag; null = Ruhetag
 *   C Jahr    jahr = { woche: Standardwoche, kw: [{ von, bis, woche }] } Kalenderwochen 1 bis 53 (ISO 8601); woche null = Betriebsruhe
 *   Ausnahmen ausnahmen = { feiertag: 'betrieb' | 'ruhe' | Tagprofil, tage: [{ von, bis, tag }] }  Feiertage und Betriebsferien (Datum 'JJJJ-MM-TT')
 * Ein Tag gehört immer zum Kalendertag: eine Nachtschicht von 22 bis 06 Uhr steht als 22–24 Uhr am ersten und 0–6 Uhr am zweiten Tag (wie das Raster im Blatt SZ der Kalkulationsvorlage).
 *
 *   betrieb(regime, jahr, o)      Betriebsstunden eines Jahres: gesamt, je Block (Früh/Spät/Nacht …), je Wochentag, je Kalenderwoche; Betriebstage, Feiertage
 *   anwesenheit(tarif, jahr, o)   Soll- und Anwesenheitsstunden je Kopf aus Tarif (Wochenstunden, Jahresstunden, Urlaub, Krankheit …), Feiertage nach Land und Region
 *   rechne(eingabe)               die vier Stufen je Funktion × Bereich, Pool je Funktion, Trennungsverlust
 *   zuschlagRegime(regime, jahr, o, regel)   Zuschlagsanteil eines Regimes (Schichtzuschläge nach Land, siehe Abschnitt „Schichtzuschläge“)
 *   vorlage(regime, o)            Kennzahlen im Rechenweg des Blatts SZ (Schichten je Woche und Tag, Stunden je Platz, Brutto-Faktor) – zum Abgleich mit der Kalkulationsvorlage
 *   pruefe(eingabe)               Hinweise zu Regimen, Tarifen und Zuordnungen
 * Tarif: wochenstunden, tageWoche (5), jahresstunden (statt Wochenstunden), urlaub, krank, schulung, freistellung (Tage), feiertage ('auto' = nach Land und Region, oder Zahl), ausfallQuote (pauschal, Anteil der Sollstunden).
 * Optionen o: land, region (Feiertage), von, bis ('JJJJ-MM-TT', Teiljahr), feiertage (Liste statt Land/Region), wochen (Betriebsstunden = Regelwoche × Wochen, wie die Vorlage mit Arbeitstage ÷ 5).
 */
(function (root) {
  'use strict';
  // Leseregel für Zahlen aus calc.js, wenn vorhanden; die Kalkulation bindet diese Datei unverändert ohne calc.js ein (dort die Ersatzregel)
  var ZAHL_TEXT = (root.PZ && root.PZ.zahlText) || (function () { try { return typeof require !== 'undefined' ? require('./calc.js').zahlText : null; } catch (e) { return null; } })() || function (v) { var n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; };   // gemeinsame Leseregel für Zahlen als Text (src/calc.js zahlText, ab 2.05)
  var FT = root.PZFT || (typeof require !== 'undefined' ? require('./feiertage.js') : null);
  var TAGNAMEN = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

  function num(v) { if (v === null || v === undefined || v === '') return null; var n = typeof v === 'number' ? v : ZAHL_TEXT(v); return isFinite(n) ? n : null; }
  // Mindestbesetzung eines Blocks: eine Zahl (gilt an jedem Tag) oder sieben Zahlen (Montag bis Sonntag, aus dem Wochenraster)
  function mindZahl(v, wt) { return Array.isArray(v) ? Math.max(0, num(v[wt]) || 0) : Math.max(0, num(v) || 0); }
  function mindMax(v) { return Array.isArray(v) ? v.reduce(function (a, x) { return Math.max(a, num(x) || 0); }, 0) : Math.max(0, num(v) || 0); }
  // Mindestbesetzung, die sich je Wochentag unterscheidet: Dann rechnet die Zeile je Tag, auch ohne eigene Mengenverteilung (nur beim Aufrunden je Schicht)
  function mindJeTag(z) { var m = z.mindest || {}; return z.runden !== 'tag' && !z.gemeinsam && Object.keys(m).some(function (b) { return Array.isArray(m[b]) && m[b].some(function (x, d) { return mindZahl(m[b], d) !== mindZahl(m[b], 0); }); }); }
  var GLEICH = [0, 1, 2, 3, 4, 5, 6].map(function () { var r = []; for (var h = 0; h < 24; h++) r.push(1); return r; });
  function mindVereint(a, b) {
    if (a === undefined || a === null) return b; if (b === undefined || b === null) return a;
    if (!Array.isArray(a) && !Array.isArray(b)) return Math.max(num(a) || 0, num(b) || 0);
    var r = []; for (var d = 0; d < 7; d++) r.push(Math.max(mindZahl(a, d), mindZahl(b, d))); return r;
  }
  // Leitungen, die andere Leitungen führen, rechnen nach ihnen (PZ.leitungsFolge); ohne den Rechenkern bleibt die Reihenfolge
  function leitungenZuletzt(zeilen) {
    if (!zeilen.some(function (z) { return Array.isArray(z.fuehrt) && z.fuehrt.length; })) return zeilen;
    var PZ = root.PZ || (typeof require !== 'undefined' ? require('./calc.js') : null), je = {}, folge = [];
    if (!PZ || !PZ.leitungsFolge) return zeilen;
    zeilen.forEach(function (z) { if (!je[z.funktionId]) { je[z.funktionId] = []; folge.push(z); } je[z.funktionId].push(z); });
    return PZ.leitungsFolge(folge, 'funktionId').reduce(function (a, z) { return a.concat(je[z.funktionId]); }, []);
  }
  function ceilTo(x, step) { return !(step > 0) ? x : Math.ceil(Math.round(x / step * 1e9) / 1e9) * step; }
  var TAG_MS = 86400000;
  function utc(y, m, d) { return new Date(Date.UTC(y, m, d)); }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function key(d) { return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()); }
  function datum(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? utc(+m[1], +m[2] - 1, +m[3]) : null; }
  // Zeitpunkt eines Datumstextes, je Text einmal gelesen: Ausnahmen werden je Kalendertag verglichen (null = kein Datum)
  var ZEITPUNKT = new Map();
  function zeitpunkt(s) {
    var v = ZEITPUNKT.get(s); if (v !== undefined) return v;
    var d = datum(s); v = d ? d.getTime() : null; if (ZEITPUNKT.size > 5000) ZEITPUNKT.clear(); ZEITPUNKT.set(s, v); return v;
  }
  function wochentag(d) { var w = d.getUTCDay(); return w === 0 ? 7 : w; }
  // ISO 8601: Woche beginnt am Montag, KW 1 enthält den ersten Donnerstag. Anfang Januar kann noch KW 52/53, Ende Dezember schon KW 1 sein.
  function isoWoche(d) {
    var tag = Math.floor(d.getTime() / TAG_MS), don = tag + 4 - wochentag(d), j = new Date(don * TAG_MS).getUTCFullYear();   // der Donnerstag der Woche bestimmt Jahr und Nummer
    return { jahr: j, kw: Math.ceil((don - Date.UTC(j, 0, 1) / TAG_MS + 1) / 7) };
  }
  function kwImJahr(jahr) { return isoWoche(utc(jahr, 11, 28)).kw; }   // der 28. Dezember liegt immer in der letzten Woche
  function zeit(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var m = /^(\d{1,2})(?::(\d{2}))?$/.exec(String(v === null || v === undefined ? '' : v).trim()); return m ? +m[1] + (+(m[2] || 0)) / 60 : null;
  }

  // ---------- Ebene A: Tagprofil ----------
  function tagInfo(t) {
    var h = 0, bl = {}, ok = true, start = false, f = ((t && t.fenster) || []).map(function (w) { return { von: zeit(w.von), bis: zeit(w.bis), block: w.block || '', fort: !!w.fort }; }).filter(function (w) { return w.von !== null && w.bis !== null; });
    f.sort(function (a, b) { return a.von - b.von; });
    f.forEach(function (w, i) {
      var d = w.bis - w.von; if (d <= 0 || w.von < 0 || w.bis > 24) ok = false;
      if (i > 0 && w.von < f[i - 1].bis - 1e-9) ok = false;
      h += Math.max(0, d); bl[w.block] = (bl[w.block] || 0) + Math.max(0, d); if (!w.fort && d > 0) start = true;
    });
    // start: An diesem Tag beginnt mindestens eine Schicht. Ein Tag, der nur den Rest einer Nachtschicht des Vortags trägt (Fenster mit fort), ist kein Betriebstag.
    return { stunden: h, bloecke: bl, gueltig: ok && h <= 24 + 1e-9, start: start };
  }

  // ---------- Ebene C: Woche für eine Kalenderwoche ----------
  function wocheFuerKw(regime, kw) {
    var j = regime.jahr || {}, id = j.woche === undefined ? null : j.woche;
    (j.kw || []).forEach(function (r) { var a = num(r.von), b = num(r.bis); if (a !== null && b !== null && kw >= a && kw <= b) id = r.woche === undefined ? null : r.woche; });
    return id;
  }
  // Tagprofil eines Datums: Datumsausnahme vor Feiertagsregel vor Wochenprofil; normal = Profil ohne Feiertagsregel (zeigt, was am Feiertag entfällt)
  function tagFuer(regime, d, feier) {
    var k = key(d), ms = d.getTime(), ex = regime.ausnahmen || {}, i, a;
    for (i = (ex.tage || []).length - 1; i >= 0; i--) { a = ex.tage[i]; var von = zeitpunkt(a.von), bis = zeitpunkt(a.bis || a.von); if (von !== null && bis !== null && ms >= von && ms <= bis) return { tag: a.tag === undefined ? null : a.tag, art: 'ausnahme' }; }
    var f = feier[k], regel = ex.feiertag === undefined ? 'betrieb' : ex.feiertag, wid = wocheFuerKw(regime, isoWoche(d).kw), w = wid && regime.woche && regime.woche[wid], normal = w ? (w.tage || [])[wochentag(d) - 1] || null : null;
    if (f !== undefined && regel !== 'betrieb') return { tag: regel === 'ruhe' ? null : regel, art: 'feiertag', name: f, normal: normal };
    return { tag: normal, art: f !== undefined ? 'feiertagBetrieb' : 'regel', name: f, normal: normal };
  }
  function feiertageMap(o, jahr) {
    var l = o.feiertage || (o.land ? FT.feiertage(o.land, o.region, jahr, o) : []), m = {}; l.forEach(function (f) { m[f.datum] = f.name; }); return m;
  }
  function bereich(jahr, o) {
    var v = o.von ? datum(o.von) : utc(jahr, 0, 1), b = o.bis ? datum(o.bis) : utc(jahr, 11, 31), a = utc(jahr, 0, 1), z = utc(jahr, 11, 31);
    return { von: v < a ? a : v, bis: b > z ? z : b };
  }

  // Regelwoche: die Standardwoche des Jahresprofils (für den Rechenweg der Vorlage)
  function regelwoche(regime) {
    var id = (regime.jahr || {}).woche, w = id && regime.woche && regime.woche[id], r = { stunden: 0, bloecke: {}, tage: 0, perWochentag: [0, 0, 0, 0, 0, 0, 0] };
    if (!w) return r;
    r.start = [false, false, false, false, false, false, false];
    (w.tage || []).forEach(function (t, i) { var ti = t && regime.tage && regime.tage[t] ? tagInfo(regime.tage[t]) : null; if (!ti || !(ti.stunden > 0)) return; r.stunden += ti.stunden; if (ti.start) { r.tage++; r.start[i] = true; } r.perWochentag[i] = ti.stunden; Object.keys(ti.bloecke).forEach(function (b) { r.bloecke[b] = (r.bloecke[b] || 0) + ti.bloecke[b]; }); });
    return r;
  }

  // ---------- Kalender-Zwischenspeicher (ab PZT 3 „Eine Personalzahl“) ----------
  // mitKalender(cache, fn): Während fn laufen betrieb(), anwesenheit(), kategorieStunden(), zuschlagSteuerfrei() (Aufrufe über die Fassungen …K und die Schnittstelle) und die Tagesgruppierung des Wochenrasters
  // über cache (ein einfaches Objekt des Aufrufers). Schlüssel ist der Inhalt der Eingaben (Regime bzw. Tarif, Jahr, Optionen), die Ergebnisse sind eingefroren.
  // Ohne mitKalender rechnet alles wie bisher. Viele Rechnungen mit demselben Kalender (Kapazität, Sensitivität) sparen so die Schleifen über die Tage des Jahres.
  var KAL = null, TEXTE = null;
  function frieren(o) { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.keys(o).forEach(function (k) { frieren(o[k]); }); Object.freeze(o); } return o; }
  // Kurzes Kennzeichen für den Inhalt eines Regimes oder Tarifs: gleicher Inhalt = gleiche Nummer im Zwischenspeicher. Den langen Text bildet jeder
  // mitKalender-Lauf je Objekt nur einmal, denn dasselbe Regime wird je Jahr, Zeile und Ruhetag abgefragt.
  function kennung(o) {
    if (!TEXTE || !o || typeof o !== 'object') return JSON.stringify(o);
    var n = TEXTE.get(o); if (n !== undefined) return n;
    var t = '#|' + JSON.stringify(o); n = KAL[t]; if (n === undefined) { n = KAL['#'] = (KAL['#'] || 0) + 1; KAL[t] = n; }
    TEXTE.set(o, n); return n;
  }
  function gemerkt(art, args, fn) {
    if (!KAL) return fn();
    var k = art + '|' + kennung(args[0]) + '|' + JSON.stringify(args.slice(1)), v = KAL[k];
    if (v === undefined) { v = frieren(fn()); KAL[k] = v; }
    return v;
  }
  function mitKalender(cache, fn) {
    var alt = KAL, texte = TEXTE; KAL = cache && typeof cache === 'object' ? cache : null; TEXTE = KAL && typeof WeakMap !== 'undefined' ? new WeakMap() : null;
    try { return fn(); } finally { KAL = alt; TEXTE = texte; }
  }
  function betriebK(regime, jahr, o) { return KAL ? gemerkt('b', [regime, jahr, o || null], function () { return betrieb(regime, jahr, o); }) : betrieb(regime, jahr, o); }
  function betrieb(regime, jahr, o) {
    o = o || {}; var r = bereich(jahr, o), feier = feiertageMap(o, jahr), res = { jahr: jahr, stunden: 0, bloecke: {}, perWochentag: [0, 0, 0, 0, 0, 0, 0], perKw: {}, betriebstage: 0, kalendertage: 0, feiertageBetrieb: 0, feiertageRuhe: 0, wochen: null };
    // Je Tagprofil einmal gelesen: Das Jahr hat 365 Tage, aber nur wenige verschiedene Tagprofile
    var infos = new Map(), info = function (id) { var x = infos.get(id); if (x === undefined) { x = id && regime.tage && regime.tage[id] ? tagInfo(regime.tage[id]) : null; infos.set(id, x); } return x; };
    if (o.wochen !== undefined && o.wochen !== null) {
      var rw = regelwoche(regime), wo = num(o.wochen) || 0; res.wochen = wo; res.stunden = rw.stunden * wo; res.betriebstage = rw.tage * wo;
      Object.keys(rw.bloecke).forEach(function (b) { res.bloecke[b] = rw.bloecke[b] * wo; }); res.perWochentag = rw.perWochentag.map(function (h) { return h * wo; }); return res;
    }
    for (var d = r.von; d <= r.bis; d = utc(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1)) {
      var t = tagFuer(regime, d, feier), ti = info(t.tag), h = ti ? ti.stunden : 0, wt = wochentag(d);
      res.kalendertage++;
      if (t.art === 'feiertag' && !(h > 0) && (info(t.normal) || { stunden: 0 }).stunden > 0) res.feiertageRuhe++;
      if ((t.art === 'feiertag' || t.art === 'feiertagBetrieb') && h > 0) res.feiertageBetrieb++;
      if (!(h > 0)) continue;
      res.stunden += h; if (ti.start) res.betriebstage++; res.perWochentag[wt - 1] += h;
      var kw = isoWoche(d).kw; res.perKw[kw] = (res.perKw[kw] || 0) + h;
      Object.keys(ti.bloecke).forEach(function (b) { res.bloecke[b] = (res.bloecke[b] || 0) + ti.bloecke[b]; });
    }
    return res;
  }

  // ---------- Schichtzuschläge ----------
  // Ein Zuschlagswerk gehört zu einem Land (Tarifwerk) und legt Sätze nach Tagesart und Uhrzeit fest. Die Sätze gelten für jede Stunde des Regimes nach dem Kalendertag:
  //   Werktag 0 · Samstag · Sonntag · Feiertag (nach Land und Region) · Sondertage (z. B. Weihnachten, Neujahr, 1. Mai) · Nachtzeit (nachtVon bis nachtBis, über Mitternacht erlaubt).
  // kumulieren 'hoechster' (Vorgabe, wie das Blatt SZ der Kalkulationsvorlage): je Stunde zählt der höchste anwendbare Satz; 'summe': Tagesart- und Nachtsatz addieren sich.
  // Zuschlagswerk: { id, name, land, nachtVon, nachtBis, saetze: { nacht, samstag, sonntag, feiertag }, sonder: [{ name, f: [Monat, Tag], satz }], kumulieren, quelle }
  var ZUSCHLAGSWERKE = {
    'DE-IGBAU': {
      id: 'DE-IGBAU', name: 'Deutschland: IG BAU Gebäudereinigung (RTV 2019)', land: 'DE', nachtVon: 22, nachtBis: 6, kumulieren: 'hoechster',
      saetze: { nacht: 0.30, samstag: 0.25, sonntag: 0.80, feiertag: 0.80 },
      sonder: [{ name: '1. Weihnachtstag', f: [12, 25], satz: 2 }, { name: '2. Weihnachtstag', f: [12, 26], satz: 2 }, { name: 'Neujahr', f: [1, 1], satz: 2 }, { name: 'Tag der Arbeit', f: [5, 1], satz: 2 }],
      quelle: 'Rahmentarifvertrag für die gewerblichen Beschäftigten in der Gebäudereinigung vom 31.10.2019 (allgemeinverbindlich): Nacht 30 %, Sonn- und Feiertage 80 %, Weihnachten, Neujahr und 1. Mai 200 %. Der Samstagssatz (25 %) stammt aus der Kalkulationsvorlage; die Nachtzeit 22 bis 6 Uhr und die Sätze sind im aktuellen Tarifwerk zu prüfen.'
    }
  };
  function zuschlagsregelFuer(land, eigene) {
    var l = String(land || '').toUpperCase(); if (!l) return null; var i;
    for (i = 0; i < (eigene || []).length; i++) if (String(eigene[i].land || '').toUpperCase() === l) return eigene[i];
    // Vorlagen (ZUSCHLAGSWERKE) gelten nicht von selbst: Ein Tarifwerk wird bewusst gewählt (als eigenes Zuschlagswerk übernommen), sonst kein Zuschlag
    return null;
  }
  function sonderSatz(regel, kat) { var n = kat.replace(/^sonder:/, ''), l = regel.sonder || []; for (var i = 0; i < l.length; i++) if (l[i].name === n) return num(l[i].satz) || 0; return 0; }
  function satzFuer(kat, nacht, regel) {
    var sz = regel.saetze || {}, base = kat === 'werktag' ? 0 : kat === 'samstag' ? num(sz.samstag) || 0 : kat === 'sonntag' ? num(sz.sonntag) || 0 : kat === 'feiertag' ? num(sz.feiertag) || 0 : sonderSatz(regel, kat), n = nacht ? num(sz.nacht) || 0 : 0;
    return regel.kumulieren === 'summe' ? base + n : Math.max(base, n);
  }
  function nachtAnteil(von, bis, nv, nb) {   // Stunden des Fensters [von, bis) in der Nachtzeit [nv, nb) (nv > nb: über Mitternacht)
    var ue = function (a, b, c, d) { return Math.max(0, Math.min(b, d) - Math.max(a, c)); };
    return nv > nb ? ue(von, bis, 0, nb) + ue(von, bis, nv, 24) : ue(von, bis, nv, nb);
  }
  // Stunden je Block, Tagesart und Tag/Nacht eines Jahres: { Block: { 'sonntag|nacht': h, … } }
  function kategorieStundenK(regime, jahr, o, regel) { return KAL ? gemerkt('k', [regime, jahr, o || null, regel], function () { return kategorieStunden(regime, jahr, o, regel); }) : kategorieStunden(regime, jahr, o, regel); }
  function kategorieStunden(regime, jahr, o, regel) {
    o = o || {}; var r = bereich(jahr, o), feier = feiertageMap(o, jahr), out = {}, nv = zeit(regel.nachtVon), nb = zeit(regel.nachtBis), sonder = {};
    if (nv === null || nb === null) { nv = 22; nb = 6; }
    (regel.sonder || []).forEach(function (x) { if (x.f && x.f.length === 2) sonder[p2(+x.f[0]) + '-' + p2(+x.f[1])] = x.name; });
    for (var d = r.von; d <= r.bis; d = utc(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1)) {
      var t = tagFuer(regime, d, feier), prof = t.tag && regime.tage && regime.tage[t.tag]; if (!prof) continue;
      var md = p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()), wt = wochentag(d), kat = sonder[md] !== undefined ? 'sonder:' + sonder[md] : feier[key(d)] !== undefined ? 'feiertag' : wt === 7 ? 'sonntag' : wt === 6 ? 'samstag' : 'werktag';
      (prof.fenster || []).forEach(function (w) {
        var a = zeit(w.von), b = zeit(w.bis); if (a === null || b === null || b <= a) return;
        var n = nachtAnteil(a, b, nv, nb), tg = (b - a) - n, bl = out[w.block || ''] = out[w.block || ''] || {};
        if (n > 0) bl[kat + '|nacht'] = (bl[kat + '|nacht'] || 0) + n; if (tg > 0) bl[kat + '|tag'] = (bl[kat + '|tag'] || 0) + tg;
      });
    }
    return out;
  }
  // gewichteter Zuschlag: gew = Positionen je Block (Standard 1)
  function zuschlagBerechnen(kat, regel, gew) {
    var sumH = 0, sumS = 0, ks = {};
    Object.keys(kat).forEach(function (b) {
      var w = gew && gew[b] !== undefined ? gew[b] : 1; if (!(w > 0)) return;
      Object.keys(kat[b]).forEach(function (k) {
        var nacht = /\|nacht$/.test(k), kk = k.replace(/\|(tag|nacht)$/, ''), sa = satzFuer(kk, nacht, regel), h = w * kat[b][k];
        sumH += h; sumS += h * sa; var key2 = kk + (nacht ? '|nacht' : ''); (ks[key2] = ks[key2] || { kategorie: kk, nacht: nacht, stunden: 0, satz: sa }).stunden += h;
      });
    });
    return { regel: regel.id || regel.name, anteil: sumH ? sumS / sumH : 0, aequivalent: sumS, stunden: sumH, kategorien: ks };
  }
  // Steuerfreier Teil der Zuschläge nach § 3b EStG (die Kalkulation rechnet darauf keine Sozialversicherung, § 1 SvEV): je Stunde der
  // kleinere Wert aus dem Satz des Zuschlagswerks und dem Höchstsatz. Höchstsätze vom Grundlohn: Nacht 20–6 Uhr 25 %, 0–4 Uhr 40 %, wenn
  // die Arbeit vor 0 Uhr begann; Sonntag 50 %; gesetzlicher Feiertag und 31.12. ab 14 Uhr 125 %; 24.12. ab 14 Uhr, 25./26.12. und 1.5.
  // 150 %. Sonn- und Feiertagssatz gelten auch 0–4 Uhr des Folgetags, wenn die Arbeit vor 0 Uhr begann. Der Nachtsatz kommt hinzu,
  // Sonntag und Feiertag nicht. Nur für deutsche Zuschlagswerke; sonst null.
  function tagSatz3b(md, wt, feiertag, h) {
    if (md === '12-25' || md === '12-26' || md === '05-01' || (md === '12-24' && h >= 14)) return 1.5;
    if (feiertag || (md === '12-31' && h >= 14)) return 1.25;
    return wt === 7 ? 0.5 : 0;
  }
  function hoechstsatz3b(tag, vortag, h, weiter) {
    var t = tagSatz3b(tag.md, tag.wt, tag.feiertag, h);
    if (h < 4 && weiter && vortag) t = Math.max(t, tagSatz3b(vortag.md, vortag.wt, vortag.feiertag, 23));
    return t + (h >= 20 || h < 6 ? (h < 4 && weiter ? 0.40 : 0.25) : 0);
  }
  function zuschlagSteuerfreiK(regime, jahr, o, regel, gew) { return KAL ? gemerkt('s', [regime, jahr, o || null, regel, gew || null], function () { return zuschlagSteuerfrei(regime, jahr, o, regel, gew); }) : zuschlagSteuerfrei(regime, jahr, o, regel, gew); }
  function zuschlagSteuerfrei(regime, jahr, o, regel, gew) {
    o = o || {}; if (String(regel.land || o.land || '').toUpperCase() !== 'DE') return null;
    var r = bereich(jahr, o), feier = feiertageMap(o, jahr), nv = zeit(regel.nachtVon), nb = zeit(regel.nachtBis), sonder = {}, aeq = 0;
    if (nv === null || nb === null) { nv = 22; nb = 6; }
    (regel.sonder || []).forEach(function (x) { if (x.f && x.f.length === 2) sonder[p2(+x.f[0]) + '-' + p2(+x.f[1])] = x.name; });
    function info(d) { var md = p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()), wt = wochentag(d); return { md: md, wt: wt, feiertag: feier[key(d)] !== undefined, kat: sonder[md] !== undefined ? 'sonder:' + sonder[md] : feier[key(d)] !== undefined ? 'feiertag' : wt === 7 ? 'sonntag' : wt === 6 ? 'samstag' : 'werktag' }; }
    function fenster(d) { var t = tagFuer(regime, d, feier), prof = t.tag && regime.tage && regime.tage[t.tag]; return prof ? prof.fenster || [] : []; }
    for (var d = r.von; d <= r.bis; d = utc(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1)) {
      var f = fenster(d); if (!f.length) continue;
      var vd = utc(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - 1), tag = info(d), vortag = info(vd);
      var weiter = fenster(vd).some(function (w) { return zeit(w.bis) === 24; });
      f.forEach(function (w) {
        var a = zeit(w.von), b = zeit(w.bis), g = gew && gew[w.block || ''] !== undefined ? gew[w.block || ''] : 1; if (a === null || b === null || b <= a || !(g > 0)) return;
        var p = [a, b]; [4, 6, 14, 20, nv, nb].forEach(function (x) { if (x > a && x < b) p.push(x); }); p.sort(function (x, y) { return x - y; });
        for (var i = 0; i + 1 < p.length; i++) {
          var s = p[i], e = p[i + 1], m = (s + e) / 2; if (e <= s) continue;
          var nacht = nv > nb ? m >= nv || m < nb : m >= nv && m < nb;
          aeq += g * (e - s) * Math.min(satzFuer(tag.kat, nacht, regel), hoechstsatz3b(tag, vortag, m, weiter && a === 0));
        }
      });
    }
    return aeq;
  }
  // Schichtzuschlag aus Personenstunden je Schichtblock (Übergabe ohne Tarif, pzt-uebergabe Formatversion 2). Die Kalkulation rechnet damit
  // den Zuschlag mit ihrem Zuschlagswerk, das Prozesszeitentool liefert nur die Zeitstruktur.
  //   einsatz = [{ regime, land, region, bloecke: { Schichtblock: Personenstunden im Jahr } }]
  //   betrieb = { regime: { Id: Betriebszeiten-Modell }, sop, eop ('JJJJ-MM-TT', Rumpfjahre), land, region (Rückfall für einsatz ohne Land) }
  //   regel   = Zuschlagswerk. Gewicht je Block = Personenstunden ÷ Betriebsstunden des Blocks (= Köpfe im Block).
  // → { anteil, steuerfreiAnteil (null: kein deutsches Zuschlagswerk), stunden, aequivalent } oder null (ohne Zuschlagswerk, ohne Stunden)
  function zuschlagAusEinsatz(einsatz, betrieb, jahr, regel) {
    if (!regel || !betrieb || !betrieb.regime) return null;
    var aeq = 0, hz = 0, sf = 0, sfOk = true;
    (einsatz || []).forEach(function (e) {
      var rg = betrieb.regime[e.regime]; if (!rg || !e.bloecke) return;
      var o = einsatzRahmen(e, betrieb, jahr), kat = kategorieStundenK(rg, +jahr, o, regel), gew = {};
      Object.keys(kat).forEach(function (b) { var bh = Object.keys(kat[b]).reduce(function (a, k) { return a + kat[b][k]; }, 0), ph = num(e.bloecke[b]) || 0; gew[b] = bh > 0 && ph > 0 ? ph / bh : 0; });
      var z = zuschlagBerechnen(kat, regel, gew); aeq += z.aequivalent; hz += z.stunden;
      var s = zuschlagSteuerfreiK(rg, +jahr, o, regel, gew); if (s === null) sfOk = false; else sf += s;
    });
    return hz > 0 ? { anteil: aeq / hz, steuerfreiAnteil: sfOk ? sf / hz : null, stunden: hz, aequivalent: aeq } : null;
  }
  // Personenstunden je Zeitart (Übergabe ohne Tarif): Werktag, Samstag, Sonntag und Feiertag, jeweils Tag und Nacht. Eine Stunde steht genau
  // in einer Zeitart (Feiertag vor Sonntag vor Samstag), die Summe sind die Personenstunden aus einsatz. einsatz und betrieb wie oben,
  // nacht = { von, bis } in Stunden. → { werktag, werktagNacht, samstag, samstagNacht, sonntag, sonntagNacht, feiertag, feiertagNacht }, nur Werte über 0
  var ZEITARTEN = ['werktag', 'werktagNacht', 'samstag', 'samstagNacht', 'sonntag', 'sonntagNacht', 'feiertag', 'feiertagNacht'], NACHT = { von: 22, bis: 6 };
  function zeitartenAusEinsatz(einsatz, betrieb, jahr, nacht) {
    var aus = {}, sum = {}, n = nacht || NACHT, regel = { nachtVon: n.von, nachtBis: n.bis }, b = betrieb || {};
    (einsatz || []).forEach(function (e) {
      var rg = (b.regime || {})[e.regime]; if (!rg || !e.bloecke) return;
      var kat = kategorieStundenK(rg, +jahr, einsatzRahmen(e, b, jahr), regel);
      Object.keys(e.bloecke).forEach(function (bl) { blockZeitarten(sum, kat[bl] || {}, num(e.bloecke[bl]) || 0); });
    });
    ZEITARTEN.forEach(function (a) { if (sum[a] > 0) aus[a] = sum[a]; });
    return aus;
  }
  // Land, Region und Zeitraum eines Einsatzes im Jahr (Rumpfjahre: ab SOP, bis EOP)
  function einsatzRahmen(e, b, jahr) {
    var im = function (d) { var s = d ? String(d).slice(0, 10) : ''; return s && +s.slice(0, 4) === +jahr ? s : null; };
    return { land: e.land || b.land || undefined, region: (e.land ? e.region : b.region) || undefined, von: im(b.sop), bis: im(b.eop) };
  }
  // Personenstunden eines Schichtblocks im Verhältnis seiner Betriebsstunden auf die Zeitarten legen
  function blockZeitarten(sum, k, stunden) {
    var bh = Object.keys(k).reduce(function (a, x) { return a + k[x]; }, 0); if (!(bh > 0 && stunden > 0)) return;
    Object.keys(k).forEach(function (x) { var t = x.split('|'), art = t[0] + (t[1] === 'nacht' ? 'Nacht' : ''); sum[art] = (sum[art] || 0) + stunden * k[x] / bh; });
  }
  // Zuschlagsanteil eines Regimes bei einer Position je Block (Vorschau je Regime)
  function zuschlagRegime(regime, jahr, o, regel) { return zuschlagBerechnen(kategorieStunden(regime, jahr, o, regel), regel); }

  // ---------- Tarif: Soll- und Anwesenheitsstunden je Kopf ----------
  // Soll = Werktage × Stunden je Tag (oder die vorgegebenen Jahresstunden). Anwesenheit = Soll − (Urlaub + Krankheit + Schulung + Freistellung + Feiertage auf Werktagen) × Stunden je Tag.
  function anwesenheitK(tarif, jahr, o) { return KAL ? gemerkt('a', [tarif, jahr, o || null], function () { return anwesenheit(tarif, jahr, o); }) : anwesenheit(tarif, jahr, o); }
  function anwesenheit(tarif, jahr, o) {
    o = o || {}; var r = bereich(jahr, o), tw = Math.min(7, Math.max(1, num(tarif.tageWoche) || 5)), feier = o.feiertage || (o.land ? FT.feiertage(o.land, o.region, jahr, o) : []), wJahr = 0, wBer = 0, fBer = 0, d;
    for (d = utc(jahr, 0, 1); d.getUTCFullYear() === jahr; d = utc(jahr, d.getUTCMonth(), d.getUTCDate() + 1)) if (wochentag(d) <= tw) { wJahr++; if (d >= r.von && d <= r.bis) wBer++; }
    feier.forEach(function (f) { var fd = datum(f.datum); if (fd && fd >= r.von && fd <= r.bis && wochentag(fd) <= tw) fBer++; });
    var anteil = wJahr ? wBer / wJahr : 0, ws = num(tarif.wochenstunden), js = num(tarif.jahresstunden), stdTag = js !== null && wJahr ? js / wJahr : (ws !== null ? ws / tw : 0);
    var soll = js !== null ? js * anteil : wBer * stdTag, ftTage = tarif.feiertage === undefined || tarif.feiertage === 'auto' ? fBer : (num(tarif.feiertage) || 0) * anteil;
    var tage = { urlaub: (num(tarif.urlaub) || 0) * anteil, krank: (num(tarif.krank) || 0) * anteil, schulung: (num(tarif.schulung) || 0) * anteil, freistellung: (num(tarif.freistellung) || 0) * anteil, feiertage: ftTage };
    var ab = 0; Object.keys(tage).forEach(function (k) { ab += tage[k] * stdTag; });
    var quote = Math.min(0.9, Math.max(0, num(tarif.ausfallQuote) || 0)); ab += soll * quote;   // pauschale Ausfallquote (z. B. aus den Stammdaten des Prozessplaners)
    var anw = Math.max(0, soll - ab);
    return { jahr: jahr, tageWoche: tw, werktage: wBer, stundenTag: stdTag, soll: soll, tage: tage, quote: quote, abzug: ab, anwesenheit: anw, anwesenheitstage: stdTag ? anw / stdTag : 0, bruttofaktor: anw > 0 ? soll / anw : null };
  }

  // Je Block und Wochentag: Stunden, Köpfe und davon die Köpfe, die nur die Mindestbesetzung stellt (Grundlage für leitungDazu)
  function merkeFrei(B, tag, stunden, pos, ohne) { (B.frei = B.frei || []).push({ tag: tag, stunden: stunden, pos: pos, frei: Math.max(0, pos - ohne) }); }

  // ---------- Verteilung auf Wochentage (Einsatzmodell, ab 1.100) ----------
  // z.tagesanteile = 7 Gewichte (Montag bis Sonntag) für das Volumen je Betriebstag. Jeder Betriebstag erhält Hd = Stunden × Gewicht des Wochentags ÷ Σ(Gewicht × Betriebstage dieses Wochentags im Jahr),
  // je Block des Tages gilt der Anteil z.anteile (sonst nach Betriebsstunden) und die Positionen werden je Tag aufgerundet (mindestens die Mindestbesetzung). Ergebnis: Abdeckungsstunden als Summe über alle Tage,
  // je Block die Spitze der Positionen, und die Tabelle Plätze je Wochentag und Block.
  function tagesJahr(regime, jahr, o, z, hAnw, einheit) {
    var w = (z.tagesanteile || []).map(function (x) { return Math.max(0, num(x) || 0); }); if (w.length !== 7 || !w.some(function (x) { return x > 0; })) return null;
    var rg = bereich(jahr, o), feier = feiertageMap(o, jahr), gr = {}, n = [0, 0, 0, 0, 0, 0, 0], d, mind = z.mindest || {}, anteile = z.anteile || {};
    for (d = rg.von; d <= rg.bis; d = utc(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1)) {
      var t = tagFuer(regime, d, feier), key = t.tag && regime.tage && regime.tage[t.tag] ? t.tag : null; if (!key) continue; var ti = tagInfo(regime.tage[key]); if (!(ti.stunden > 0)) continue;
      var wt = wochentag(d) - 1; n[wt]++; var gk = wt + '|' + key; gr[gk] = gr[gk] || { wt: wt, ti: ti, c: 0 }; gr[gk].c++;
    }
    var zs = 0; for (var i = 0; i < 7; i++) zs += w[i] * n[i]; if (!(zs > 0)) return null;
    var bl = {}, tab = [{}, {}, {}, {}, {}, {}, {}], abd = 0;
    Object.keys(gr).forEach(function (k) {
      var g = gr[k], Hd = hAnw * w[g.wt] / zs, namen = Object.keys(g.ti.bloecke), aS = namen.reduce(function (a, b) { return a + (num(anteile[b]) || 0); }, 0);
      namen.forEach(function (b) {
        var bh = g.ti.bloecke[b], share = aS > 0 ? (num(anteile[b]) || 0) / aS : g.ti.stunden ? bh / g.ti.stunden : 0, bed = bh > 0 ? Hd * share / bh : 0, mi = mindZahl(mind[b], g.wt), pos = bh > 0 ? Math.max(mi, ceilTo(bed, einheit)) : 0;
        var B = bl[b] = bl[b] || { stunden: 0, abd: 0, bedarf: 0, pos: 0 }; merkeFrei(B, g.wt, bh * g.c, pos, bh > 0 ? ceilTo(bed, einheit) : 0); B.stunden += bh * g.c; B.abd += pos * bh * g.c; B.bedarf = Math.max(B.bedarf, bed); B.pos = Math.max(B.pos, pos); abd += pos * bh * g.c; tab[g.wt][b] = Math.max(tab[g.wt][b] || 0, pos);
      });
    });
    return { abd: abd, bloecke: bl, tabelle: tab, betriebstage: n, anteile: w.map(function (x) { return x / w.reduce(function (a, b) { return a + b; }, 0); }) };
  }

  // ---------- Stufe 0 mit 7 x 24-Gewichtsmatrix (KONZEPT-BETRIEBSPLANUNG.md Abschnitt 7, Phase P3) ----------
  // z.gewichte = 7 x 24 Gewichte (Wochentag x Stunde) des Wochenvolumens. Zellen ohne Betrieb zählen nicht.
  // Gleiche Matrix (Gleichverteilung) -> null: dann rechnet die bestehende Stufe wie heute (Regelfall-Garantie).
  function gewichtsMatrix(z) {
    var g = z && z.gewichte; if (!Array.isArray(g) || g.length !== 7) return null;
    var m = [];
    for (var d = 0; d < 7; d++) {
      if (!Array.isArray(g[d]) || g[d].length !== 24) return null;
      var r = []; for (var h = 0; h < 24; h++) r.push(Math.max(0, num(g[d][h]) || 0));
      m.push(r);
    }
    return m;
  }
  function istGleichverteilung(m) {
    var v = null;
    for (var d = 0; d < 7; d++) for (var h = 0; h < 24; h++) { if (v === null) v = m[d][h]; else if (m[d][h] !== v) return false; }
    return true;
  }
  // Wie tagesJahr, aber das Gewicht je Wochentag und Block ist die Summe der Matrixzellen (statt tagesanteile x schichtanteile)
  function tagesJahrMatrix(regime, jahr, o, z, hAnw, einheit, m) {
    var rg = bereich(jahr, o), feier = feiertageMap(o, jahr), gr = {}, n = [0, 0, 0, 0, 0, 0, 0], d, mind = z.mindest || {};
    for (d = rg.von; d <= rg.bis; d = utc(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1)) {
      var t = tagFuer(regime, d, feier), key = t.tag && regime.tage && regime.tage[t.tag] ? t.tag : null; if (!key) continue; var ti = tagInfo(regime.tage[key]); if (!(ti.stunden > 0)) continue;
      var wt = wochentag(d) - 1; n[wt]++; var gk = wt + '|' + key; gr[gk] = gr[gk] || { wt: wt, key: key, ti: ti, c: 0 }; gr[gk].c++;
    }
    // Stundenbereiche je Blockname aus den Fenstern des Tagprofils
    function bereiche(key) {
      var bm = {};
      (((regime.tage || {})[key] || {}).fenster || []).forEach(function (w) {
        var v = zeit(w.von), b = zeit(w.bis); if (v === null || b === null || b <= v) return;
        (bm[w.block || ''] = bm[w.block || ''] || []).push([v, b]);
      });
      return bm;
    }
    function gewicht(bm, b, wt) { var g = 0; (bm[b] || []).forEach(function (r) { for (var h = Math.max(0, Math.floor(r[0])); h < Math.min(24, Math.ceil(r[1])); h++) { var s = Math.max(0, Math.min(r[1], h + 1) - Math.max(r[0], h)); if (s > 0) g += m[wt][h] * s; } }); return g; }   // exakte Schnittlaenge je Stunde: keine Doppelzaehlung der Uebergangsstunde bei nicht-ganzzahligen Schichten
    var w = {};
    Object.keys(gr).forEach(function (k) {
      var g = gr[k], bm = bereiche(g.key), sum = 0;
      Object.keys(g.ti.bloecke).forEach(function (b) { sum += gewicht(bm, b, g.wt); });
      w[k] = sum;
    });
    var zs = 0; Object.keys(gr).forEach(function (k) { zs += w[k] * gr[k].c; });
    if (!(zs > 0)) return null;
    var bl = {}, tab = [{}, {}, {}, {}, {}, {}, {}], abd = 0;
    Object.keys(gr).forEach(function (k) {
      var g = gr[k], Hd = hAnw * w[k] / zs, bm = bereiche(g.key), namen = Object.keys(g.ti.bloecke);
      namen.forEach(function (b) {
        var bh = g.ti.bloecke[b], gw = gewicht(bm, b, g.wt);
        var share = w[k] > 0 ? gw / w[k] : 0, bed = bh > 0 ? Hd * share / bh : 0, mi = mindZahl(mind[b], g.wt), pos = bh > 0 ? Math.max(mi, ceilTo(bed, einheit)) : 0;
        var B = bl[b] = bl[b] || { stunden: 0, abd: 0, bedarf: 0, pos: 0 }; merkeFrei(B, g.wt, bh * g.c, pos, bh > 0 ? ceilTo(bed, einheit) : 0); B.stunden += bh * g.c; B.abd += pos * bh * g.c; B.bedarf = Math.max(B.bedarf, bed); B.pos = Math.max(B.pos, pos); abd += pos * bh * g.c; tab[g.wt][b] = Math.max(tab[g.wt][b] || 0, pos);
      });
    });
    return { abd: abd, bloecke: bl, tabelle: tab, betriebstage: n, gewichte: m };
  }

  // ---------- Wochenraster: Gewichte je Schicht und Wochentag des Schichtbeginns (Prozesszeitentool 3) ----------
  // z.schichtGewichte = 7 Objekte (Montag bis Sonntag) { Block: Gewicht }: Anteil der Wochenmenge, den die Schicht trägt, die an diesem Wochentag beginnt.
  // Eine Schicht zählt zu dem Tag, an dem sie beginnt: Das Fenster des Beginns trägt in nach die Stunden nach Mitternacht (22–24 Uhr mit nach: 6 = Nachtschicht bis 6 Uhr).
  // Fenster mit fort: true sind der Rest am Folgetag; sie stehen im Tagprofil für alle Auswertungen nach Uhrzeit (Betriebsstunden, Zuschläge) und zählen hier nicht noch einmal.
  // Fällt der Beginntag aus (Feiertag mit Betriebsruhe), entfällt die ganze Schicht. Je Schicht wird einzeln aufgerundet, mindestens die Mindestbesetzung des Blocks
  // (z.mindest[Block] als Zahl oder als sieben Zahlen je Wochentag des Schichtbeginns). mindest[Wochentag][Block] und mindestStunden nennen, wo und wie viel sie über den Mengenbedarf hinaus bindet.
  // Tage des Jahres nach Wochentag und Tagprofil gruppiert (Schichten, die dort beginnen, und ihre Anzahl); unabhängig von den Stunden der Zeile
  function schichtTage(regime, jahr, o) {
    var rg = bereich(jahr, o), feier = feiertageMap(o, jahr), gr = {}, n = [0, 0, 0, 0, 0, 0, 0], d;
    function beginne(key) {
      return (((regime.tage || {})[key] || {}).fenster || []).map(function (w) { var v = zeit(w.von), b = zeit(w.bis); return w.fort || v === null || b === null || !(b > v) ? null : { block: w.block || '', dauer: b - v + Math.max(0, num(w.nach) || 0) }; }).filter(Boolean);
    }
    for (d = rg.von; d <= rg.bis; d = utc(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1)) {
      var t = tagFuer(regime, d, feier), key = t.tag && regime.tage && regime.tage[t.tag] ? t.tag : null; if (!key) continue;
      var wt = wochentag(d) - 1, gk = wt + '|' + key; if (!gr[gk]) { var f = beginne(key); if (!f.length) continue; gr[gk] = { wt: wt, fen: f, c: 0 }; }
      gr[gk].c++; n[wt]++;
    }
    return { gr: gr, n: n };
  }
  // Köpfe über die Schichten eines Tages verteilt: zusammen so viele, wie die Stunden brauchen (4,08 → 2 + 2 + 1); jede Schicht mit Menge bekommt mindestens einen.
  // l = [{ bedarf, dauer }] → [Köpfe]
  function koepfeJeTag(l) {
    var soll = l.reduce(function (a, x) { return a + x.bedarf * x.dauer; }, 0), p = l.map(function (x) { return x.bedarf > 1e-9 ? Math.max(1, Math.floor(x.bedarf + 1e-9)) : 0; });
    function ist() { return l.reduce(function (a, x, i) { return a + p[i] * x.dauer; }, 0); }
    while (ist() < soll - 1e-6) {
      var k = -1; l.forEach(function (x, i) { if (x.dauer > 0 && x.bedarf > 1e-9 && (k < 0 || x.bedarf - p[i] > l[k].bedarf - p[k] + 1e-9)) k = i; });
      if (k < 0) break; p[k]++;
    }
    return p;
  }
  // Rundung der Köpfe einer Schicht (z.runden): Regelfall je Schicht aufrunden; „tag“ über die Schichten des Tages; „gemeinsam“ mit dem Faktor aus rundeGemeinsam()
  function schichtKoepfe(z, g, einheit, bedarf) {
    if (z.gemeinsam) return function (w, be, mi) { return Math.max(mi, be) * ((z.gemeinsam.faktor[g.wt] || {})[w.block] || 1); };
    if (z.runden !== 'tag') return function (w, be) { return ceilTo(be, einheit); };
    var p = koepfeJeTag(g.fen.map(function (w) { return { bedarf: bedarf(w), dauer: w.dauer }; }));
    return function (w) { return p[g.fen.indexOf(w)]; };
  }
  function tagesJahrSchicht(regime, jahr, o, z, hAnw, einheit) {
    var sg = z.schichtGewichte; if (!Array.isArray(sg) || sg.length !== 7) return null;
    var tg = gemerkt('g', [regime, jahr, o || null], function () { return schichtTage(regime, jahr, o); }), gr = tg.gr, n = tg.n, mind = z.mindest || {};
    function gew(g, w) { return Math.max(0, num((sg[g.wt] || {})[w.block]) || 0); }
    var zs = 0; Object.keys(gr).forEach(function (k) { var g = gr[k]; g.fen.forEach(function (w) { zs += gew(g, w) * g.c; }); });
    if (!(zs > 0)) return null;
    var bl = {}, tab = [{}, {}, {}, {}, {}, {}, {}], bed = [{}, {}, {}, {}, {}, {}, {}], mit = [{}, {}, {}, {}, {}, {}, {}], abd = 0, std = 0, mStd = 0;
    Object.keys(gr).forEach(function (k) {
      var g = gr[k], plan = schichtKoepfe(z, g, einheit, function (w) { return hAnw * gew(g, w) / zs / w.dauer; });
      g.fen.forEach(function (w) {
        var b = w.block, be = hAnw * gew(g, w) / zs / w.dauer, mi = mindZahl(mind[b], g.wt), ohne = plan(w, be, mi), pos = Math.max(mi, ohne);
        if (mi > 0) mit[g.wt][b] = Math.max(mit[g.wt][b] || 0, mi);
        var B = bl[b] = bl[b] || { stunden: 0, abd: 0, bedarf: 0, pos: 0, mind: 0 }, mh = Math.max(0, mi - ohne) * w.dauer * g.c; mStd += mh; B.mind += mh; merkeFrei(B, g.wt, w.dauer * g.c, pos, ohne); B.stunden += w.dauer * g.c; B.abd += pos * w.dauer * g.c; B.bedarf = Math.max(B.bedarf, be); B.pos = Math.max(B.pos, pos);
        abd += pos * w.dauer * g.c; std += w.dauer * g.c; tab[g.wt][b] = Math.max(tab[g.wt][b] || 0, pos); bed[g.wt][b] = Math.max(bed[g.wt][b] || 0, be);
      });
    });
    if (z.gemeinsam) Object.keys(bl).forEach(function (b) { bl[b].pos = (tab[z.gemeinsam.tag[b]] || {})[b] || 0; });   // Köpfe am stärksten Tag: Die Summe über die Bereiche ist ganz
    return { abd: abd, bloecke: bl, tabelle: tab, bedarf: bed, mindest: mit, mindestStunden: mStd, betriebstage: n.slice(), tage: n.reduce(function (a, x) { return a + x; }, 0), stunden: std };
  }

  // ---------- Pausenregelung (ab 2.17; ab 2.18 ohne „bezahlt“: das entscheidet die Kalkulation) ----------
  // o.pause = { regel: 'gemeinsam' | 'versetzt', min: Pause je Schicht in Minuten }. Ohne Angabe gilt „versetzt“ ohne Pause (wie bis 2.16).
  // Die Pause liegt außerhalb der Arbeitszeit. Das Prozesszeitentool rechnet länderunabhängig nur mit Zeit: Arbeitsstunden (abdeckung.stunden),
  // Pausenstunden und Anwesenheit = Arbeit + Pause (zeile.pause). Ob und wie die Pause bezahlt wird, legt die Kalkulation mit dem Tarif fest.
  //   versetzt (Ablösung): Die Position ist das ganze Schichtfenster besetzt, die Ablösung deckt die Pausen. Je Arbeitsstunde kommen
  //     Pause ÷ Arbeitszeit Pausenstunden dazu; Positionen und Arbeitsstunden ändern sich nicht.
  //   gemeinsam (der Betrieb ruht): Je Position arbeitet in einer Schicht eine Person ohne Ablösung. Nutzbar und gearbeitet werden
  //     min(Fenster − Pause, Arbeitszeit) je Schicht, dazu kommt die Pause.
  // Arbeitszeit = Stunden je Tag des Tarifs (Stammdaten: Schichtzeit, ohne Pause). Fenster = Länge des Schichtblocks am Regeltag des Regimes.
  // Stunden reiner Anwesenheit (z. praesenz, aus den Besetzungsfenstern) brauchen keine Umrechnung: Sie sind schon die Besetzung des Fensters.
  function pauseVon(o) {
    var p = o && o.pause; if (!p || typeof p !== 'object') return null;
    var h = Math.max(0, num(p.min) || 0) / 60, gemeinsam = p.regel === 'gemeinsam';
    return gemeinsam || h > 0 ? { regel: gemeinsam ? 'gemeinsam' : 'versetzt', gemeinsam: gemeinsam, h: h } : null;
  }
  function praesenzJahr(z, jahr) { return z.praesenz && typeof z.praesenz === 'object' ? num(z.praesenz[jahr]) || 0 : num(z.praesenz) || 0; }
  // Länge je Schichtblock am Regeltag: Stunden des Blocks in der Regelwoche ÷ Tage, an denen der Block beginnt (Rest einer Nachtschicht am Folgetag zählt zum Beginn)
  function blockLaengen(regime) {
    var id = (regime.jahr || {}).woche, w = id && regime.woche && regime.woche[id], h = {}, t = {}, out = {};
    ((w && w.tage) || []).forEach(function (tk) {
      var start = {}; (((tk && (regime.tage || {})[tk]) || {}).fenster || []).forEach(function (f) {
        var a = zeit(f.von), b = zeit(f.bis), bl = f.block || ''; if (a === null || b === null || !(b > a)) return;
        h[bl] = (h[bl] || 0) + b - a; if (!f.fort) start[bl] = 1;
      });
      Object.keys(start).forEach(function (bl) { t[bl] = (t[bl] || 0) + 1; });
    });
    Object.keys(h).forEach(function (bl) { if (t[bl]) out[bl] = h[bl] / t[bl]; });
    return blockLaengenRest(regime, out);
  }
  // Blöcke, die nur außerhalb der Regelwoche vorkommen (Sondertage, Profile einzelner Kalenderwochen): Länge aus den Tagesprofilen, in denen sie beginnen
  function blockLaengenRest(regime, out) {
    var h = {}, t = {};
    Object.keys(regime.tage || {}).forEach(function (tk) {
      var start = {}; ((regime.tage[tk] || {}).fenster || []).forEach(function (f) {
        var a = zeit(f.von), b = zeit(f.bis), bl = f.block || ''; if (out[bl] !== undefined || a === null || b === null || !(b > a)) return;
        h[bl] = (h[bl] || 0) + b - a; if (!f.fort) start[bl] = 1;
      });
      Object.keys(start).forEach(function (bl) { t[bl] = (t[bl] || 0) + 1; });
    });
    Object.keys(h).forEach(function (bl) { if (t[bl]) out[bl] = h[bl] / t[bl]; });
    return out;
  }
  // Faktoren eines Blocks je Fensterstunde: nutz = Arbeitsstunden (nutzbar am Platz), pause = Pausenstunden
  function pausenFaktor(P, L, stdTag) {
    var az = stdTag > 0 ? stdTag : L;
    if (!P.gemeinsam || !(L > 0)) return { nutz: 1, pause: az > 0 ? P.h / az : 0, fenster: L || null };
    var nutzbar = Math.max(0, Math.min(L - P.h, az));
    return { nutz: nutzbar > 0 ? nutzbar / L : 1, pause: nutzbar > 0 ? Math.min(P.h, L) / L : 0, fenster: L, nutzbar: nutzbar, knapp: nutzbar < az - 1e-9 };
  }
  // Wirkung der Pausenregelung auf eine Zeile: Prozessstunden (hPz) und Anwesenheit (hPr) getrennt, Faktoren je Block und gewichtetes Mittel
  function pausenWirkung(regime, bo, an, o, z, jahr, hAnw) {
    var P = pauseVon(o); if (!P) return null;
    var pr = praesenzJahr(z, jahr), hPr = Math.min(hAnw, Math.max(0, pr)), hPz = hAnw - hPr;
    var L = blockLaengen(regime), f = {}, sb = 0, su = 0, knapp = false;
    Object.keys(bo.bloecke).forEach(function (b) { var x = f[b] = pausenFaktor(P, L[b], an.stundenTag), w = bo.bloecke[b]; sb += w; su += w * x.nutz; if (x.knapp) knapp = true; });
    var nutz = sb > 0 ? su / sb : 1;
    return { regel: P.regel, pauseMin: Math.round(P.h * 60 * 100) / 100, hPz: hPz, hPr: hPr, bloecke: f, nutz: nutz, hEff: hPz / nutz + hPr, knapp: knapp };
  }
  // Positionen je Block ohne eigene Tagesverteilung: Bedarf = Anwesenheit × Anteil ÷ Blockstunden (mit Pausenregelung: Prozessstunden ÷ nutzbarer Anteil)
  function standardBloecke(bo, z, hAnw, einheit, PW) {
    var namen = Object.keys(bo.bloecke), summeBh = namen.reduce(function (a, b) { return a + bo.bloecke[b]; }, 0), anteile = z.anteile || {}, aSum = namen.reduce(function (a, b) { return a + (num(anteile[b]) || 0); }, 0);
    var l = namen.map(function (b) {
      var bh = bo.bloecke[b], ant = aSum > 0 ? (num(anteile[b]) || 0) / aSum : (summeBh ? bh / summeBh : 0), pf = PW ? PW.bloecke[b] : null, hB = pf ? PW.hPz / pf.nutz + PW.hPr : hAnw;
      var bedarf = bh > 0 ? hB * ant / bh : 0, mi = mindMax((z.mindest || {})[b]);
      return { name: b, stunden: bh, anteil: ant, bedarf: bedarf, mindest: mi, ohneMindest: ceilTo(bedarf, einheit), positionen: bh > 0 ? Math.max(mi, ceilTo(bedarf, einheit)) : 0 };
    });
    if (z.runden === 'tag') koepfeJeTag(l.map(function (x) { return { bedarf: x.bedarf, dauer: x.stunden }; })).forEach(function (n, i) { l[i].ohneMindest = n; l[i].positionen = Math.max(l[i].mindest, n); });
    l.forEach(function (x) { x.frei = [{ stunden: x.stunden, pos: x.positionen, frei: Math.max(0, x.positionen - x.ohneMindest) }]; delete x.ohneMindest; });
    return l;
  }
  function tagesBloecke(td, z) {
    return Object.keys(td.bloecke).map(function (b) { var B = td.bloecke[b]; return { name: b, stunden: B.stunden, anteil: td.abd > 0 ? B.abd / td.abd : 0, bedarf: B.bedarf, mindest: mindMax((z.mindest || {})[b]), positionen: B.pos, mittel: B.stunden > 0 ? B.abd / B.stunden : 0, frei: B.frei }; });
  }
  // Faktoren der Pausenregelung an die Blöcke schreiben (Arbeitsstunden und Pausenstunden je Fensterstunde)
  function blockFaktoren(PW, bloecke) {
    if (PW) bloecke.forEach(function (b) { var f = PW.bloecke[b.name]; if (f) { b.arbeitFaktor = f.nutz; b.pausenFaktor = f.pause; } });
    return bloecke;
  }
  // Stunden, die die Mindestbesetzung über den Mengenbedarf bindet, als Arbeitsstunden wie abdeckung.stunden (ohne die gemeinsame Pause)
  function mindestArbeit(td, PW) {
    if (!PW || !(td.mindestStunden > 0)) return td.mindestStunden;
    return Object.keys(td.bloecke).reduce(function (a, b) { var f = PW.bloecke[b]; return a + (td.bloecke[b].mind || 0) * (f && f.nutz > 0 ? f.nutz : 1); }, 0);
  }
  // Arbeits- und Pausenstunden eines Blocks mit p Positionen (Leitung, Abdeckung, Übergabe)
  function blockArbeit(b, p) { return p * b.stunden * (b.arbeitFaktor > 0 ? b.arbeitFaktor : 1); }
  function blockPause(b, p) { return p * b.stunden * (b.pausenFaktor > 0 ? b.pausenFaktor : 0); }
  // Leitung über die Spanne (p Köpfe) in einem Block: Sie füllt zuerst Köpfe, die nur die Mindestbesetzung stellt; erst darüber kommen welche
  // hinzu (je Schicht gilt der größere Wert). mittel = zusätzliche Köpfe im Mittel der Stunden, spitze = höchste Besetzung danach
  function leitungDazu(b, p) {
    var l = b.frei || [], dazu = l.reduce(function (a, x) { return a + x.stunden * Math.max(0, p - x.frei); }, 0);
    if (!l.some(function (x) { return x.frei > 0; }) || !(b.stunden > 0)) return { mittel: p, spitze: b.positionen + p };
    return { mittel: dazu / b.stunden, spitze: l.reduce(function (a, x) { return Math.max(a, x.pos + Math.max(0, p - x.frei)); }, 0) };
  }
  // Köpfe der Leitung auch in die Tabelle je Wochentag und Block schreiben
  function leitungInTabelle(z, lei) {
    if (!z.wochentage) return;
    var neu = z.wochentage.tabelle.map(function (t) { return Object.assign({}, t); });
    z.positionen.bloecke.forEach(function (b) {
      var p = lei[b.name]; if (!p) return;
      (b.frei || []).forEach(function (x) { neu[x.tag][b.name] = Math.max(neu[x.tag][b.name] || 0, x.pos + Math.max(0, p - x.frei)); });
    });
    z.wochentage.tabelle = neu;
  }
  // Köpfe der Leitung in die gerechnete Zeile übernehmen: Stunden, Pausen, FTE, Köpfe je Block und Schichtzuschlag
  function leitungEintragen(z, lei, dazu, mehr, kx, jahr) {
    leitungInTabelle(z, lei);
    z.leitung = lei; z.abdeckung.stunden += mehr.arbeit;
    pauseDazu(z.pause, mehr.arbeit, mehr.pause);
    z.abdeckung.fteNetto = z.brutto.sollProKopf ? z.abdeckung.stunden / z.brutto.sollProKopf : 0;
    z.brutto.fte = z.brutto.anwesenheitProKopf ? z.abdeckung.stunden / z.brutto.anwesenheitProKopf : 0;
    // Die Leitungspositionen zählen als Köpfe je Block (Übergabe: Köpfe, Blöcke) und tragen den Schichtzuschlag ihres Blocks (bis 2.13 ohne beides, Version 2.14)
    var gewL = {};
    z.positionen.bloecke.forEach(function (b) {
      var D = dazu[b.name] || { mittel: 0, spitze: b.positionen };
      gewL[b.name] = blockGewicht(b) + D.mittel;
      b.positionen = D.spitze; if (b.mittel !== undefined && b.stunden > 0) b.mittel += D.mittel;
    });
    z.positionen.spitze = z.positionen.bloecke.reduce(function (a, b) { return Math.max(a, b.positionen); }, 0);
    if (kx && kx.regel && (kx.o.wochen === undefined || kx.o.wochen === null)) {
      var zuL = zuschlagBerechnen(kategorieStundenK(kx.rg, jahr, kx.o, kx.regel), kx.regel, gewL), sfL = zuschlagSteuerfreiK(kx.rg, jahr, kx.o, kx.regel, gewL);
      zuL.steuerfrei = sfL; zuL.steuerfreiAnteil = sfL === null ? null : (zuL.stunden ? sfL / zuL.stunden : 0); z.zuschlag = zuL;
    }
  }
  function blockGewicht(b) { return b.mittel !== undefined ? b.mittel : b.positionen; }
  function arbeitsStunden(PW, bloecke, abdF) {
    return PW ? bloecke.reduce(function (a, b) { return a + blockArbeit(b, blockGewicht(b)); }, 0) : abdF;
  }
  // Leitung: Arbeits- und Pausenstunden der abgeleiteten Positionen in der Pausenangabe nachtragen
  function pauseDazu(P, arbeit, pause) { if (P) { P.arbeitsStunden += arbeit; P.pausenStunden += pause; P.anwesenheitsStunden += arbeit + pause; } }
  function pausenAngabe(PW, bloecke, abdF, abd) {
    if (!PW) return null; var bl = {}, ps = bloecke.reduce(function (a, b) { return a + blockPause(b, blockGewicht(b)); }, 0);
    Object.keys(PW.bloecke).forEach(function (b) { var x = PW.bloecke[b]; bl[b] = { fenster: x.fenster, nutzbar: x.nutzbar === undefined ? x.fenster : x.nutzbar, faktorArbeit: x.nutz, faktorPause: x.pause }; });
    return { regel: PW.regel, pauseMin: PW.pauseMin, prozessStunden: PW.hPz, praesenzStunden: PW.hPr, fensterStunden: abdF, arbeitsStunden: abd, pausenStunden: ps, anwesenheitsStunden: abd + ps, bloecke: bl, knapp: PW.knapp };
  }

  // ---------- Die vier Stufen ----------
  // Zeile: { id, funktion, bereich, regime, tarif, stunden (Zahl oder {Jahr: h}: produktive Prozessstunden), nettoFaktor (produktive Zeit je Anwesenheitsstunde = (1 − Verteilzeit) × Leistungsfaktor, Standard 1),
  //   mindest { Block: n }, anteile { Block: Anteil } (Standard: nach Betriebsstunden des Blocks), einheit (Rundung der Positionen: 1, 0,5, 0,25; 0 = keine) }
  function zeile(z, regime, tarif, jahr, o) {
    var pj = null;
    if (z.profil) { pj = profilJahr(regime, jahr, o, z.profil, z.mindest); z = Object.assign({}, z, { stunden: pj.stunden, nettoFaktor: 1, anteile: pj.bloecke }); }   // Besetzungsprofil: Die Stunden sind Anwesenheit, kein Netto-Faktor
    var bo = betriebK(regime, jahr, o), an = anwesenheitK(tarif, jahr, o), nf = num(z.nettoFaktor) > 0 ? num(z.nettoFaktor) : 1;
    // Ganzjahreswerte je Kopf (ohne Begrenzung auf SOP/EOP) für die Übergabe an die Kalkulation: Arbeitszeit und Ausfall gelten dort als Kosten je Kopf
    var anJ = o.von || o.bis ? anwesenheitK(tarif, jahr, Object.assign({}, o, { von: null, bis: null })) : an;
    var h = z.stunden && typeof z.stunden === 'object' ? num(z.stunden[jahr]) || 0 : num(z.stunden) || 0, hAnw = h / nf, einheit = z.einheit === undefined || z.einheit === null || z.einheit === '' ? 1 : num(z.einheit) || 0;
    var PW = pj ? null : pausenWirkung(regime, bo, an, o, z, jahr, hAnw), hT = PW ? PW.hEff : hAnw;   // Pausenregelung: Tagesverteilungen rechnen mit dem Mittel der Blöcke
    var gm = gewichtsMatrix(z);
    var td = !pj && z.tagesanteile ? tagesJahr(regime, jahr, o, z, hT, einheit)
      : !pj && z.schichtGewichte ? tagesJahrSchicht(regime, jahr, o, z, hT, einheit)
      : (!pj && gm && !istGleichverteilung(gm) && gm.some(function (r) { return r.some(function (x) { return x > 0; }); })) ? tagesJahrMatrix(regime, jahr, o, z, hT, einheit, gm)
      : !pj && mindJeTag(z) ? (Object.keys(z.anteile || {}).length ? tagesJahr(regime, jahr, o, Object.assign({}, z, { tagesanteile: [1, 1, 1, 1, 1, 1, 1] }), hT, einheit) : tagesJahrMatrix(regime, jahr, o, z, hT, einheit, GLEICH)) : null;
    var bloecke = blockFaktoren(PW, td ? tagesBloecke(td, z) : standardBloecke(bo, z, hAnw, einheit, PW));
    var abdF = pj ? pj.abdeckung : td ? td.abd : bloecke.reduce(function (a, b) { return a + b.positionen * b.stunden; }, 0), abd = arbeitsStunden(PW, bloecke, abdF), spitze = bloecke.reduce(function (a, b) { return Math.max(a, b.positionen); }, 0), zu = null;
    if (z.zuschlagRegel && (o.wochen === undefined || o.wochen === null)) { var gew = {}; bloecke.forEach(function (b) { gew[b.name] = td ? b.mittel : b.positionen; }); zu = zuschlagBerechnen(kategorieStundenK(regime, jahr, o, z.zuschlagRegel), z.zuschlagRegel, gew); var sfr = zuschlagSteuerfreiK(regime, jahr, o, z.zuschlagRegel, gew); zu.steuerfrei = sfr; zu.steuerfreiAnteil = sfr === null ? null : (zu.stunden ? sfr / zu.stunden : 0); }
    return {
      id: z.id, funktionId: z.funktionId, funktion: z.funktion, bereichId: z.bereichId, bereich: z.bereich, regime: z.regime, tarif: z.tarif, land: o.land || '', region: o.region || '', jahr: jahr, zuschlag: zu,
      leistung: { stunden: h, anwesenheitsStunden: hAnw, plaetze: bo.stunden ? hAnw / bo.stunden : 0, fte: an.soll ? hAnw / an.soll : 0 },
      positionen: { bloecke: bloecke, spitze: spitze },
      abdeckung: { stunden: abd, fteNetto: an.soll ? abd / an.soll : 0, betriebsstunden: td && td.stunden !== undefined ? td.stunden : bo.stunden, betriebstage: td && td.tage !== undefined ? td.tage : bo.betriebstage },
      brutto: { fte: an.anwesenheit ? abd / an.anwesenheit : 0, faktor: an.bruttofaktor, anwesenheitProKopf: an.anwesenheit, sollProKopf: an.soll,
        ganzjahr: { tageWoche: anJ.tageWoche, werktage: anJ.werktage, stundenTag: anJ.stundenTag, soll: anJ.soll, anwesenheit: anJ.anwesenheit, tage: anJ.tage, quote: anJ.quote, sollZeitraum: an.soll, anwesenheitZeitraum: an.anwesenheit } },
      pause: pausenAngabe(PW, bloecke, abdF, abd),
      auslastung: abd > 0 ? hAnw / abd : null, leerlaufStunden: Math.max(0, abd - hAnw), eigen: !!z.eigen, wochentage: td ? { anteile: td.anteile, tabelle: td.tabelle, betriebstage: td.betriebstage, bedarf: td.bedarf, jeSchicht: td.bedarf ? true : undefined, mindest: td.mindest, mindestStunden: mindestArbeit(td, PW) } : null,
      profil: pj ? { raster: profilBedarf(regime, z.profil, z.mindest), stunden: pj.stunden, bloecke: pj.bloecke, jeTag: pj.jeTag, tage: pj.tage, ausserhalb: pj.ausserhalb, fteNetto: an.soll ? pj.stunden / an.soll : 0 } : null
    };
  }

  // ---------- Besetzungsprofil: Personen je Wochentag und Stunde statt Leistung in Jahresstunden ----------
  // raster: 7 Zeilen (Montag bis Sonntag) mit je 24 Werten (Personen in der Stunde h bis h+1). Je Betriebstag des Regimes zählen die Stunden innerhalb der Betriebsfenster;
  // Stunden außerhalb der Fenster (oder an Tagen ohne Betrieb) bleiben außen vor und werden gemeldet. Ergebnis: Jahresstunden, Stunden je Block, Stunden je Wochentag und Betriebstage je Wochentag.
  function profilRaster(r) {
    var out = [], d, h; if (!Array.isArray(r)) return null;
    for (d = 0; d < 7; d++) { var z = Array.isArray(r[d]) ? r[d] : [], row = []; for (h = 0; h < 24; h++) row.push(Math.max(0, num(z[h]) || 0)); out.push(row); }
    return out;
  }
  function profilSummen(r) {
    var ras = profilRaster(r); if (!ras) return null; var je = ras.map(function (z) { return z.reduce(function (a, v) { return a + v; }, 0); });
    return { jeTag: je, woche: je.reduce(function (a, v) { return a + v; }, 0), spitze: ras.reduce(function (a, z) { return Math.max(a, Math.max.apply(null, z)); }, 0) };
  }
  // Bedarf je Wochentag und Stunde der Regelwoche: Profil, mindestens die Mindestbesetzung des Blocks (nur innerhalb der Betriebsfenster)
  function profilBedarf(regime, r, mindest) {
    var ras = profilRaster(r), mind = mindest || {}, wid = (regime.jahr || {}).woche, w = wid && regime.woche && regime.woche[wid]; if (!ras) return null;
    return ras.map(function (z, d) { var t = w ? (w.tage || [])[d] : null, f = t && regime.tage && regime.tage[t] ? regime.tage[t].fenster || [] : [];
      return z.map(function (v, h) { var mi = 0; f.forEach(function (x) { var a = zeit(x.von), b = zeit(x.bis); if (a !== null && b !== null && h >= a - 1e-9 && h < b - 1e-9) mi = num(mind[x.block || '']) || 0; }); return Math.max(v, mi); }); });
  }
  function profilJahr(regime, jahr, o, r, mindest) {
    o = o || {}; var ras = profilRaster(r), mind = mindest || {}, res = { stunden: 0, abdeckung: 0, bloecke: {}, ausserhalb: 0, jeTag: [0, 0, 0, 0, 0, 0, 0], tage: [0, 0, 0, 0, 0, 0, 0] }; if (!ras) return res;
    var cache = {}, wid0 = (regime.jahr || {}).woche, wk0 = wid0 && regime.woche && regime.woche[wid0];
    function regelTag(wt) { return wk0 && (wk0.tage || [])[wt] ? (regime.tage || {})[wk0.tage[wt]] : null; }
    function blockJeStunde(tagKey) {
      if (cache[tagKey]) return cache[tagKey]; var bl = []; for (var h = 0; h < 24; h++) bl.push(null);
      (((regime.tage || {})[tagKey] || {}).fenster || []).forEach(function (w) { var a = zeit(w.von), b = zeit(w.bis); if (a === null || b === null) return; for (var h2 = Math.ceil(a - 1e-9); h2 < b - 1e-9 && h2 < 24; h2++) if (h2 >= 0) bl[h2] = w.block || ''; });
      return (cache[tagKey] = bl);
    }
    function tag(wt, tagKey, mal) {
      if (tagKey) res.tage[wt] += mal; var bl = tagKey ? blockJeStunde(tagKey) : null;
      if (!tagKey) { if (!regelTag(wt)) for (var h0 = 0; h0 < 24; h0++) res.ausserhalb += ras[wt][h0] * mal; return; }   // Feiertag, Betriebsferien: Tag entfällt; kein Betrieb an diesem Wochentag: Profilstunden zählen nicht und werden gemeldet
      for (var h = 0; h < 24; h++) { var n = ras[wt][h] * mal; if (bl && bl[h] !== null) { var mi = (num(mind[bl[h]]) || 0) * mal; res.abdeckung += Math.max(n, mi); if (n > 0) { res.stunden += n; res.jeTag[wt] += n; res.bloecke[bl[h]] = (res.bloecke[bl[h]] || 0) + n; } } else if (n > 0) res.ausserhalb += n; }
    }
    if (o.wochen !== undefined && o.wochen !== null) {
      var wid = (regime.jahr || {}).woche, w = wid && regime.woche && regime.woche[wid], wo = num(o.wochen) || 0;
      for (var i = 0; i < 7; i++) tag(i, w ? (w.tage || [])[i] || null : null, wo); return res;
    }
    var rg = bereich(jahr, o), feier = feiertageMap(o, jahr);
    for (var d = rg.von; d <= rg.bis; d = utc(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1)) { var t = tagFuer(regime, d, feier); tag(wochentag(d) - 1, t.tag && regime.tage && regime.tage[t.tag] ? t.tag : null, 1); }
    return res;
  }

  // Land und Region einer Zeile: Angabe am Bereich, sonst die des Projekts (Feiertage, Anwesenheit und Zuschlagswerk folgen dem Land)
  function zeilenOptionen(z, e) {
    var eigen = z.land !== undefined && z.land !== null && z.land !== '';
    return { land: eigen ? z.land : e.land, region: eigen ? z.region : e.region, von: e.von, bis: e.bis, feiertage: e.feiertage, wochen: e.wochen, pause: e.pause };
  }
  // Funktionen, die ihre Bereiche gemeinsam besetzen (z.runden 'gemeinsam'): Der Bedarf wird je Wochentag und Schicht erst über alle Bereiche summiert und dann aufgerundet;
  // jeder Bereich trägt seinen Anteil. Voraussetzung ist das Wochenraster (gleiche Schichten in allen Bereichen). An Feiertagen, an denen nur ein Teil der Bereiche läuft, gilt derselbe Faktor.
  function rundeGemeinsam(e, jahr) {
    var gr = {}; (e.zeilen || []).forEach(function (z) {
      if (z.runden !== 'gemeinsam' || !z.schichtGewichte || z.profil || !(e.regime || {})[z.regime] || !(e.tarife || {})[z.tarif]) return;
      var k = z.funktionId + '|' + wirksamesLand(z, e); (gr[k] = gr[k] || []).push(z);
    });
    var fak = {}, n = 0;
    Object.keys(gr).forEach(function (k) {
      if (gr[k].length < 2) return; var sum = [{}, {}, {}, {}, {}, {}, {}];
      gr[k].forEach(function (z) {
        var t = zeile(Object.assign({}, z, { einheit: 0, runden: '' }), e.regime[z.regime], e.tarife[z.tarif], jahr, zeilenOptionen(z, e)).wochentage;
        ((t && t.tabelle) || []).forEach(function (b, d) { Object.keys(b).forEach(function (n) { sum[d][n] = (sum[d][n] || 0) + b[n]; }); });
      });
      var f = sum.map(function (b) { var o = {}; Object.keys(b).forEach(function (n) { o[n] = b[n] > 0 ? ceilTo(b[n], 1) / b[n] : 1; }); return o; });
      var tag = {}; sum.forEach(function (b, d) { Object.keys(b).forEach(function (n) { if (tag[n] === undefined || ceilTo(b[n], 1) > ceilTo(sum[tag[n]][n], 1) + 1e-9) tag[n] = d; }); });   // stärkster Tag je Schicht, für alle Bereiche derselbe
      gr[k].forEach(function (z) { fak[z.id] = { faktor: f, tag: tag }; n++; });
    });
    return n ? Object.assign({}, e, { zeilen: e.zeilen.map(function (z) { return fak[z.id] ? Object.assign({}, z, { gemeinsam: fak[z.id] }) : z; }) }) : e;
  }
  function rechne(e) {
    e = rundeGemeinsam(e || {}, +e.jahr); var jahr = +e.jahr;
    var kontext = {};   // je Zeilen-Id: Regime, Optionen und Zuschlagsregel, damit die Leitung ihren Zuschlag nachrechnen kann
    var zeilen = (e.zeilen || []).map(function (z) {
      var rg = (e.regime || {})[z.regime], tf = (e.tarife || {})[z.tarif]; if (!rg || !tf) return { id: z.id, funktionId: z.funktionId, funktion: z.funktion, bereich: z.bereich, fehler: !rg ? 'Regime „' + z.regime + '“ fehlt' : 'Tarif „' + z.tarif + '“ fehlt' };
      var oz = zeilenOptionen(z, e), zz = zeile(z, rg, tf, jahr, oz);
      kontext[z.id] = { rg: rg, o: oz, regel: z.zuschlagRegel };
      zz.runden = z.runden; zz.spanne = z.spanne; zz.fuehrt = z.fuehrt; zz.spanneSchicht = z.spanneSchicht; zz.gruppe = z.gruppe;   // E4/E11: durchgereicht für Pool-Key und Leitung
      return zz;
    });
    // E11 Leitung: je Bereich und Block = ceil(Positionen der geführten Qualifikationen / Spanne); bei spanneSchicht mindestens 1, wenn geführt wird.
    // Eine Mindestbesetzung der Leitung kommt nicht obendrauf: Je Block gilt der größere Wert (PZT-93).
    // Die Leitung erhöht die Abdeckungsstunden der leitenden Zeile (und damit Netto-/Brutto-FTE); sie ist eine abgeleitete Position, kein eigener Leistungsbedarf.
    var nachBereich = {};
    zeilen.forEach(function (z) { if (!z.fehler) { var k = z.bereichId || z.bereich || ''; (nachBereich[k] = nachBereich[k] || []).push(z); } });
    leitungenZuletzt(zeilen).forEach(function (z) {
      if (z.fehler) return; var N = num(z.spanne); if (!(N > 0)) return;
      var grp = nachBereich[z.bereichId || z.bereich || ''] || [];
      var gef = (Array.isArray(z.fuehrt) && z.fuehrt.length ? z.fuehrt : grp.filter(function (x) { return !(num(x.spanne) > 0); }).map(function (x) { return x.funktionId; }));
      var lei = {}, dazu = {}, geleitet = false, extra = 0, extraP = 0;
      (z.positionen.bloecke || []).forEach(function (b) {
        var sum = 0;
        grp.forEach(function (x) {
          if (x.funktionId === z.funktionId || gef.indexOf(x.funktionId) < 0) return;
          var bb = (x.positionen.bloecke || []).filter(function (y) { return y.name === b.name; })[0];
          sum += bb ? bb.positionen : 0;
        });
        if (!(sum > 0)) return;
        var p = Math.ceil(sum / N - 1e-9); if (z.spanneSchicht) p = Math.max(1, p);
        var D = dazu[b.name] = leitungDazu(b, p);
        lei[b.name] = p; geleitet = geleitet || b.stunden > 0; extra += blockArbeit(b, D.mittel); extraP += blockPause(b, D.mittel);
      });
      if (geleitet) leitungEintragen(z, lei, dazu, { arbeit: extra, pause: extraP }, kontext[z.id], jahr);
    });
    zeilen.forEach(function (z) { if (!z.fehler) z.positionen.bloecke.forEach(function (b) { delete b.frei; }); });
    // Pool je Funktion: die Köpfe aller Bereiche zusammen, einmal gerundet (Springer decken mehrere Bereiche ab). Liegen Bereiche in verschiedenen Ländern, gibt es je Land einen eigenen Pool.
    var pools = {}, einheit = e.poolEinheit === undefined || e.poolEinheit === null ? 1 : num(e.poolEinheit) || 0, laenderZ = {};
    zeilen.forEach(function (z) { if (!z.fehler) laenderZ[z.land || ''] = 1; });
    var mehrere = Object.keys(laenderZ).length > 1;
    zeilen.forEach(function (z) {
      if (z.fehler) return; var gk = z.gruppe ? 'grp:' + z.gruppe : z.funktion; var pk = mehrere ? gk + ' · ' + (z.land || 'ohne Land') : gk;
      var p = pools[pk] = pools[pk] || { funktion: z.funktion, gruppe: z.gruppe || '', land: z.land || '', bereiche: 0, leistungFte: 0, abdeckungsStunden: 0, fteNetto: 0, fteBrutto: 0, leistungStunden: 0, zuschlagAequivalent: 0, zuschlagBasis: 0, zeilen: [] };
      p.bereiche++; p.leistungFte += z.leistung.fte; p.abdeckungsStunden += z.abdeckung.stunden; p.fteNetto += z.abdeckung.fteNetto; p.fteBrutto += z.brutto.fte; p.leistungStunden += z.leistung.anwesenheitsStunden; p.zeilen.push(z.id);
      if (z.zuschlag) { p.zuschlagAequivalent += z.zuschlag.aequivalent; p.zuschlagBasis += z.zuschlag.stunden; }
    });
    Object.keys(pools).forEach(function (k) {
      var p = pools[k]; p.fteBruttoGerundet = ceilTo(p.fteBrutto, einheit); p.auslastung = p.abdeckungsStunden > 0 ? p.leistungStunden / p.abdeckungsStunden : null;
      p.zuschlagAnteil = p.zuschlagBasis > 0 ? p.zuschlagAequivalent / p.zuschlagBasis : null; p.trennung = trennung(e, p, zeilen, jahr);
    });
    // Übersicht je Land: Abdeckung, FTE und Zuschlag der Länder getrennt
    var laender = {};
    Object.keys(pools).forEach(function (k) {
      var p = pools[k], L = laender[p.land] = laender[p.land] || { land: p.land, abdeckungsStunden: 0, fteNetto: 0, fteBrutto: 0, fteBruttoGerundet: 0, zuschlagAequivalent: 0, zuschlagBasis: 0 };
      L.abdeckungsStunden += p.abdeckungsStunden; L.fteNetto += p.fteNetto; L.fteBrutto += p.fteBrutto; L.fteBruttoGerundet += p.fteBruttoGerundet; L.zuschlagAequivalent += p.zuschlagAequivalent; L.zuschlagBasis += p.zuschlagBasis;
    });
    Object.keys(laender).forEach(function (k) { var L = laender[k]; L.zuschlagAnteil = L.zuschlagBasis > 0 ? L.zuschlagAequivalent / L.zuschlagBasis : null; });
    return { jahr: jahr, zeilen: zeilen, pools: pools, laender: laender };
  }
  // Trennungsverlust: Abdeckung der getrennten Bereiche minus Abdeckung, wenn die Bereiche zusammengelegt wären (nur bei gleichem Regime und Tarif)
  function wirksamesLand(z, e) { return z.land !== undefined && z.land !== null && z.land !== '' ? String(z.land) : String(e.land || ''); }
  function trennung(e, pool, zeilen, jahr) {
    var zs = (e.zeilen || []).filter(function (z) { return z.funktion === pool.funktion && wirksamesLand(z, e) === String(pool.land || ''); }), o = zeilenOptionen(zs[0] || {}, e);
    if (zs.length < 2 || zs.some(function (z) { return z.regime !== zs[0].regime || z.tarif !== zs[0].tarif; })) return null;
    var rg = (e.regime || {})[zs[0].regime], tf = (e.tarife || {})[zs[0].tarif]; if (!rg || !tf) return null;
    var mi = {}; zs.forEach(function (z) { Object.keys(z.mindest || {}).forEach(function (b) { mi[b] = mindVereint(mi[b], z.mindest[b]); }); });
    var z0 = zs[0], h = 0, pr = 0; zs.forEach(function (z) { var nf = num(z.nettoFaktor) > 0 ? num(z.nettoFaktor) : 1, hh = z.stunden && typeof z.stunden === 'object' ? num(z.stunden[jahr]) || 0 : num(z.stunden) || 0; h += hh / nf; pr += praesenzJahr(z, jahr); });
    var z1 = zeile({ funktion: z0.funktion, stunden: h, praesenz: pr, nettoFaktor: 1, mindest: mi, anteile: z0.anteile, einheit: z0.einheit, profil: z0.profil, tagesanteile: z0.tagesanteile, gewichte: z0.gewichte, schichtGewichte: z0.schichtGewichte }, rg, tf, jahr, o), an = anwesenheitK(tf, jahr, o);
    var diff = pool.abdeckungsStunden - z1.abdeckung.stunden; return { stunden: diff, fte: an.anwesenheit ? diff / an.anwesenheit : 0, zusammengelegt: z1.abdeckung.stunden };
  }

  // ---------- Rechenweg der Kalkulationsvorlage (Blatt SZ) ----------
  // Schichten je Woche = Σ ROUND(Stunden je Tag ÷ Schichtzeit); Schichten je Tag = ROUNDUP(Schichten je Woche ÷ Betriebstage); Stunden je Woche und Platz = Schichtzeit × Schichten je Woche ÷ Schichten je Tag;
  // Stunden je Jahr = Stunden je Woche × Wochen; Brutto-Faktor = Stunden je Jahr ÷ produktive Jahresstunden − 1.
  function vorlage(regime, o) {
    o = o || {}; var sz = num(o.schichtzeit) || 8, rw = regelwoche(regime), sw = 0;
    rw.perWochentag.forEach(function (h) { sw += Math.round(h / sz + 1e-9); });
    var bt = rw.tage, st = bt ? Math.ceil(sw / bt - 1e-9) : 0, shw = st ? sz * sw / st : 0, wochen = num(o.wochen), jh = wochen !== null ? shw * wochen : null, prod = num(o.produktiv);
    return { schichtenWoche: sw, schichtenTag: st, stundenWoche: shw, stundenJahr: jh, bruttoFaktor: jh !== null && prod ? jh / prod - 1 : null, betriebstage: bt, stundenRegelwoche: rw.stunden };
  }

  // ---------- Wochenraster 7 × 24 bzw. 7 × 48 (Regime-Editor) ----------
  // rasterAusRegime(regime, wocheId, schritt): je Wochentag ein Feld je Stunde (schritt 1, Vorgabe) oder je halbe Stunde (schritt 0.5) mit dem
  //   Block-Namen ('' = kein Betrieb). Im Stundenraster werden halbe Stunden auf volle Stunden gerundet; das Halbstundenraster bildet Schichten
  //   wie 06:00–15:30 genau ab (Viertelstunden werden auf halbe Stunden gerundet).
  // regimeAusRaster: schreibt das Raster als Tagprofile der Woche zurück (aufeinanderfolgende Felder desselben Blocks = ein Einsatzfenster), räumt nicht
  //   mehr genutzte Tagprofile ab. Die Auflösung folgt der Länge der Zeilen (24 oder 48 Felder).
  function rasterAusRegime(regime, wocheId, schritt) {
    var s = schritt === 0.5 ? 0.5 : 1, n = Math.round(24 / s), w = regime.woche && regime.woche[wocheId], r = [];
    for (var d = 0; d < 7; d++) {
      var row = []; for (var h = 0; h < n; h++) row.push('');
      var t = w && w.tage && w.tage[d] && regime.tage && regime.tage[w.tage[d]];
      ((t && t.fenster) || []).forEach(function (f) { var a = zeit(f.von), b = zeit(f.bis); if (a === null || b === null) return; for (var x = Math.round(a / s); x < Math.round(b / s); x++) if (x >= 0 && x < n) row[x] = f.block || 'Betrieb'; });
      r.push(row);
    }
    return r;
  }
  function regimeAusRaster(regime, wocheId, raster, name) {
    var c = JSON.parse(JSON.stringify(regime)); c.tage = c.tage || {}; c.woche = c.woche || {};
    var w = c.woche[wocheId] = c.woche[wocheId] || { name: name || wocheId, tage: [] }; if (name) w.name = name; w.tage = [];
    Object.keys(c.tage).forEach(function (k) { if (k.indexOf(wocheId + '_') === 0) delete c.tage[k]; });
    var n = (raster || []).some(function (z) { return z && z.length === 48; }) ? 48 : 24, s = 24 / n;
    for (var d = 0; d < 7; d++) {
      var row = (raster && raster[d]) || [], f = [], h = 0;
      while (h < n) { var b = row[h] || ''; if (!b) { h++; continue; } var e = h; while (e < n && (row[e] || '') === b) e++; f.push({ von: h * s, bis: e * s, block: b }); h = e; }
      if (!f.length) { w.tage.push(null); continue; }
      var id = wocheId + '_' + d; c.tage[id] = { name: TAGNAMEN[d], fenster: f }; w.tage.push(id);
    }
    var benutzt = {}; Object.keys(c.woche).forEach(function (k) { (c.woche[k].tage || []).forEach(function (t) { if (t) benutzt[t] = 1; }); });
    var ex = c.ausnahmen || {}; if (ex.feiertag && ex.feiertag !== 'ruhe' && ex.feiertag !== 'betrieb') benutzt[ex.feiertag] = 1; (ex.tage || []).forEach(function (t) { if (t.tag) benutzt[t.tag] = 1; });
    Object.keys(c.tage).forEach(function (k) { if (!benutzt[k]) delete c.tage[k]; });
    return c;
  }
  // Uhrzeit als Text: 6 → „06:00“, 15.5 → „15:30“, 24 → „24:00“
  function zeitText(v) { var z = zeit(v); if (z === null) return ''; var m = Math.round(z * 60), hh = Math.floor(m / 60), mm = m % 60; return p2(hh) + ':' + p2(mm); }

  // ---------- Prüfung ----------
  function pruefe(e) {
    e = e || {}; var out = [], add = function (level, msg) { out.push({ level: level, msg: msg }); };
    Object.keys(e.regime || {}).forEach(function (id) {
      var rg = e.regime[id], n = 'Regime „' + (rg.name || id) + '“';
      Object.keys(rg.tage || {}).forEach(function (t) { if (!tagInfo(rg.tage[t]).gueltig) add('error', n + ': Tagprofil „' + (rg.tage[t].name || t) + '“ überschneidet sich, liegt außerhalb von 0 bis 24 Uhr oder hat mehr als 24 Stunden'); });
      Object.keys(rg.woche || {}).forEach(function (w) {
        var tg = rg.woche[w].tage || []; if (tg.length !== 7) add('error', n + ': Wochenprofil „' + (rg.woche[w].name || w) + '“ braucht genau 7 Tage (Montag bis Sonntag)');
        tg.forEach(function (t) { if (t && !(rg.tage || {})[t]) add('error', n + ': Wochenprofil „' + (rg.woche[w].name || w) + '“ verweist auf ein fehlendes Tagprofil „' + t + '“'); });
      });
      ((rg.jahr || {}).kw || []).forEach(function (r) { var a = num(r.von), b = num(r.bis); if (a === null || b === null || a < 1 || b > 53 || a > b) add('error', n + ': Kalenderwochen ' + r.von + '–' + r.bis + ' liegen nicht zwischen 1 und 53'); else if (r.woche && !(rg.woche || {})[r.woche]) add('error', n + ': Kalenderwochen ' + r.von + '–' + r.bis + ' verweisen auf ein fehlendes Wochenprofil'); });
      if (!(rg.jahr && rg.jahr.woche && (rg.woche || {})[rg.jahr.woche])) add('error', n + ': keine Standardwoche gewählt');
      else if (!(regelwoche(rg).stunden > 0)) add('warn', n + ': die Standardwoche hat keine Betriebsstunden');
    });
    Object.keys(e.tarife || {}).forEach(function (id) {
      var t = e.tarife[id], n = 'Tarif „' + (t.name || id) + '“';
      if (!(num(t.wochenstunden) > 0) && !(num(t.jahresstunden) > 0)) add('error', n + ': Wochenstunden oder Jahresstunden fehlen');
      if (num(t.wochenstunden) !== null && num(t.wochenstunden) > 60) add('warn', n + ': mehr als 60 Wochenstunden');
      if (num(t.urlaub) !== null && num(t.urlaub) > 40) add('warn', n + ': mehr als 40 Urlaubstage');
    });
    (e.zeilen || []).forEach(function (z) {
      var n = 'Zeile „' + (z.funktion || '?') + (z.bereich ? ' / ' + z.bereich : '') + '“';
      if (!(e.regime || {})[z.regime]) add('error', n + ': kein Regime zugeordnet'); if (!(e.tarife || {})[z.tarif]) add('error', n + ': kein Tarif zugeordnet');
    });
    return out;
  }

  // ---------- Vorlagen: die fünf Schichtmodelle der Kalkulationsvorlage ----------
  function vorlagenRegime() {
    var tage = {
      leer: { name: 'ohne Betrieb', fenster: [] },
      frueh: { name: 'Früh', fenster: [{ von: 6, bis: 14, block: 'Früh' }] },
      frueh_spaet: { name: 'Früh + Spät', fenster: [{ von: 6, bis: 14, block: 'Früh' }, { von: 14, bis: 22, block: 'Spät' }] },
      drei: { name: '3 Schichten', fenster: [{ von: 0, bis: 6, block: 'Nacht' }, { von: 6, bis: 14, block: 'Früh' }, { von: 14, bis: 22, block: 'Spät' }, { von: 22, bis: 24, block: 'Nacht' }] },
      drei_bis22: { name: '3 Schichten bis 22 Uhr', fenster: [{ von: 0, bis: 6, block: 'Nacht' }, { von: 6, bis: 14, block: 'Früh' }, { von: 14, bis: 22, block: 'Spät' }] },
      sa_bis14: { name: 'Samstag bis 14 Uhr', fenster: [{ von: 0, bis: 6, block: 'Nacht' }, { von: 6, bis: 14, block: 'Früh' }] },
      so_ab22: { name: 'Sonntag ab 22 Uhr', fenster: [{ von: 22, bis: 24, block: 'Nacht' }] }
    };
    function r(id, name, wt, ft) { var w = {}; w[id] = { name: name, tage: wt }; return { id: id, name: name, tage: tage, woche: w, jahr: { woche: id, kw: [] }, ausnahmen: { feiertag: ft, tage: [] } }; }
    return {
      'MO-FR 1': r('MO-FR 1', 'MO-FR 1', ['frueh', 'frueh', 'frueh', 'frueh', 'frueh', null, null], 'ruhe'),
      'MO-FR 2': r('MO-FR 2', 'MO-FR 2', ['frueh_spaet', 'frueh_spaet', 'frueh_spaet', 'frueh_spaet', 'frueh_spaet', null, null], 'ruhe'),
      'SO-SA 3': r('SO-SA 3', 'SO-SA 3', ['drei', 'drei', 'drei', 'drei', 'drei', 'sa_bis14', 'so_ab22'], 'betrieb'),
      'SO-FR 3': r('SO-FR 3', 'SO-FR 3', ['drei', 'drei', 'drei', 'drei', 'drei_bis22', null, 'so_ab22'], 'betrieb'),
      '24/7': r('24/7', '24/7', ['drei', 'drei', 'drei', 'drei', 'drei', 'drei', 'drei'], 'betrieb')
    };
  }

  // ---------- Deckungs-Heatmap der Regelwoche (7 x 24): Bedarf vs. Besetzung ----------
  // Reine Anzeige-Rechnung (Register 9 Ergebnis, P2): Soll = Anwesenheitsbedarf der Regelwoche je Zeile,
  // auf die Zellen verteilt nach der Gewichtsmatrix der Verteilung (ohne Matrix: gleich auf die Betriebsstunden);
  // Ist = Positionen je Schicht (Block) bzw. Besetzungsprofil. Klasse je Zelle wie im Stundenraster des Kalenders:
  // sg gedeckt, sl Luecke (zu wenig besetzt), so mehr besetzt als noetig, sk kein Betrieb laut Regime.
  // eingabeZeilen: Zeilen aus res.eingabe[y].zeilen (tragen gewichte und id), ergZeilen: res.ergebnis[y].zeilen.
  function deckungWoche(regs, eingabeZeilen, ergZeilen) {
    function z24(v) { var r = []; for (var h = 0; h < 24; h++) r.push(v); return r; }
    regs = regs || {}; var ez = {}, d, h;
    (eingabeZeilen || []).forEach(function (z) { if (z && z.id !== undefined) ez[z.id] = z; });
    var betrieb = [], soll = [], ist = [], klasse = [];
    for (d = 0; d < 7; d++) { betrieb.push(z24(false)); soll.push(z24(0)); ist.push(z24(0)); klasse.push(z24('sk')); }
    (ergZeilen || []).forEach(function (z) {
      if (!z || z.fehler) return;
      var rg = regs[z.regime]; if (!rg) return;
      var wid = (rg.jahr || {}).woche, ras = rasterAusRegime(rg, wid), rw = regelwoche(rg), ei = ez[z.id] || {};
      var bo = num(z.abdeckung && z.abdeckung.betriebsstunden) || 0, anw = num(z.leistung && z.leistung.anwesenheitsStunden) || 0;
      var hAnwW = bo > 0 && rw.stunden > 0 ? anw * rw.stunden / bo : 0;
      var g = gewichtsMatrix(ei), sumG = 0, d2, h2;
      if (g) for (d2 = 0; d2 < 7; d2++) for (h2 = 0; h2 < 24; h2++) if (ras[d2][h2]) sumG += g[d2][h2];
      var pos = {}; ((z.positionen && z.positionen.bloecke) || []).forEach(function (b) { pos[b.name] = num(b.positionen) || 0; });
      var prof = z.profil && Array.isArray(z.profil.raster) ? z.profil.raster : null;
      for (d = 0; d < 7; d++) for (h = 0; h < 24; h++) {
        var bl = ras[d][h]; if (!bl) continue;
        betrieb[d][h] = true;
        soll[d][h] += hAnwW * (g && sumG > 0 ? g[d][h] / sumG : (rw.stunden > 0 ? 1 / rw.stunden : 0));
        ist[d][h] += prof ? (num(prof[d] && prof[d][h]) || 0) : (pos[bl] || 0);
      }
    });
    var luecke = 0, fehl = 0, ueber = 0, betriebZellen = 0;
    for (d = 0; d < 7; d++) for (h = 0; h < 24; h++) {
      if (!betrieb[d][h]) { klasse[d][h] = 'sk'; continue; }
      betriebZellen++;
      var b = soll[d][h], s = ist[d][h];
      if (b > 1e-6) {
        if (s < b - 1e-6) { klasse[d][h] = 'sl'; luecke++; fehl += b - s; }
        else if (s > b + 1e-6) { klasse[d][h] = 'so'; ueber += s - b; }
        else klasse[d][h] = 'sg';
      } else klasse[d][h] = s > 1e-6 ? 'so' : 'sk';
    }
    return { betrieb: betrieb, soll: soll, ist: ist, klasse: klasse, sum: { betriebZellen: betriebZellen, lueckeStunden: luecke, fehlPersonenStunden: fehl, ueberPersonenStunden: ueber } };
  }

  // ---------- KW-Gantt eines Jahres (P3): je Kalenderwoche das Wochenprofil des Regimes + Feiertage ----------
  // Rueckgabe: [{ kw, woche (id oder null = Betriebsruhe), montag ('JJJJ-MM-TT'), feiertage (Anzahl in der KW) }]
  function kwJahr(regime, jahr, o) {
    o = o || {}; var n = kwImJahr(jahr), feier = feiertageMap(o, jahr), out = [];
    var jan4 = utc(jahr, 0, 4), mo0 = utc(jan4.getUTCFullYear(), jan4.getUTCMonth(), jan4.getUTCDate() - (wochentag(jan4) - 1));
    for (var kw = 1; kw <= n; kw++) {
      var mo = utc(mo0.getUTCFullYear(), mo0.getUTCMonth(), mo0.getUTCDate() + (kw - 1) * 7), f = 0, d;
      for (d = 0; d < 7; d++) { var dd = utc(mo.getUTCFullYear(), mo.getUTCMonth(), mo.getUTCDate() + d); if (feier[key(dd)]) f++; }
      out.push({ kw: kw, woche: wocheFuerKw(regime, kw), montag: key(mo), feiertage: f });
    }
    return out;
  }

  var api = { ZEITARTEN: ZEITARTEN, NACHT: NACHT, zeitartenAusEinsatz: zeitartenAusEinsatz, mindVereint: mindVereint, zeitText: zeitText, profilBedarf: profilBedarf, profilJahr: profilJahr, profilSummen: profilSummen, profilRaster: profilRaster, betrieb: betriebK, anwesenheit: anwesenheitK, mitKalender: mitKalender, rechne: rechne, vorlage: vorlage, pruefe: pruefe, vorlagenRegime: vorlagenRegime, isoWoche: isoWoche, kwImJahr: kwImJahr, tagInfo: tagInfo, zeit: zeit, regelwoche: regelwoche, feiertageVorhanden: function (land) { return !!land && FT.landKey(land) !== null; }, zuschlagsregelFuer: zuschlagsregelFuer, pauseVon: pauseVon, blockLaengen: blockLaengen, pausenFaktor: pausenFaktor, zuschlagRegime: zuschlagRegime, kategorieStunden: kategorieStundenK, zuschlagBerechnen: zuschlagBerechnen, zuschlagSteuerfrei: zuschlagSteuerfreiK, zuschlagAusEinsatz: zuschlagAusEinsatz, hoechstsatz3b: hoechstsatz3b, satzFuer: satzFuer, ZUSCHLAGSWERKE: ZUSCHLAGSWERKE, rasterAusRegime: rasterAusRegime, regimeAusRaster: regimeAusRaster, tagesJahrMatrix: tagesJahrMatrix, gewichtsMatrix: gewichtsMatrix, istGleichverteilung: istGleichverteilung, deckungWoche: deckungWoche, kwJahr: kwJahr, TAGNAMEN: TAGNAMEN };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PZABD = api;
})(typeof window !== 'undefined' ? window : this);
