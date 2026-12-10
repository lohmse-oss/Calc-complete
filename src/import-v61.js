/* Import aus der Kalkulationsmappe LOG_KALKULATIONSTOOL V6.1 (Entscheidung Nr. 15).
 *
 *   importiere(zellen, o) → { projekt, hinweise, herkunft, version }
 *
 * zellen: { Blatt: { Zelle: Wert } } mit den berechneten Werten der Mappe, wie tools/v61-import/zellen.py sie liest.
 * Gelesen werden die Eingaben und die Stammdaten, die die Mappe verwendet hat (Tarif je Lohngruppe, Steigerungen, Feiertage,
 * Inflation): Das Projekt rechnet danach mit demselben Stand wie die Mappe. Die Zellbezüge stammen aus der Vorlage V6.1;
 * eine V6.0 hat in den Eingabebereichen dieselbe Lage, nur die Übersicht MGMT liegt vier Zeilen höher. version nennt den
 * erkannten Aufbau ('6.1' oder '6.0'); rechne(projekt, { excel: true, excelVersion: version }) rechnet dann wie die Mappe.
 * Die IMP-Blätter liest der Import über ihre Verweise (Pseudoblatt _VERWEISE): Wer dort Zeilen gelöscht hat, dessen
 * Positionen laufen in der Projektierungsphase nicht mit (Vorlauf 0). Von Hand überschriebene Preise meldet ein Hinweis.
 * herkunft nennt je Projektwert die Zelle, aus der er stammt (für die Anzeige „aus der Mappe übernommen“).
 * o.namen: false ersetzt alle Bezeichnungen durch neutrale (Funktion 1, Position 2 …), z. B. für Testdaten aus Kundenprojekten.
 */
(function (root) {
  'use strict';

  var BLOCK_SPALTE = { personal: 'N', capex: 'O', opex: 'P', fremd: 'Q', miete: 'R', sopro: 'S', implementierung: 'T' };
  var SATZ_ZEILE = { gewinn: 7, risiko: 8, verhandlung: 9, hv: 11, bu: 12, nl: 13 };
  var MODELLE = [['J', 'L', 'X42'], ['AA', 'AC', 'AO42'], ['AR', 'AT', 'BF42'], ['BI', 'BK', 'BW42'], ['BZ', 'CB', 'CN42']];
  var JAHR_SPALTEN = 'KLMNOPQRST'.split('');            // FTE_PROD K–T: Projektjahr 1–10
  var OH_SPALTEN = 'GHIJKLMNOP'.split('');              // FTE_OH G–P
  var MENGE_SPALTEN = 'CDEFGHIJKL'.split('');           // PREISE C–L
  // CBD-Zeile je Eingabezeile: [Blatt, erste Eingabezeile, letzte, erste CBD-Zeile]
  var CBD = [['FTE_OH', 20, 29, 9], ['FTE_PROD', 28, 57, 20], ['CAPEX', 7, 56, 52], ['OPEX', 7, 26, 104], ['OPEX', 35, 104, 125],
    ['FREMD', 8, 27, 196], ['MIETE', 8, 20, 218], ['MIETE', 28, 40, 232], ['SOPRO', 7, 26, 247]];
  var CBD_IMP = [268, 272];                              // Implementierung: Standortteam, Anlaufteam, Miete, Leasing, Verbräuche

  function spalte(c) { var n = 0; for (var i = 0; i < c.length; i++) n = n * 26 + c.charCodeAt(i) - 64; return n; }
  function buchstabe(n) { var s = ''; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = (n - m - 1) / 26; } return s; }
  function zahl(v) { return typeof v === 'number' && isFinite(v) ? v : null; }
  function text(v) { return v === null || v === undefined ? '' : String(v).trim(); }
  function ja(v) { return text(v).toUpperCase() === 'JA'; }

  function importiere(zellen, o) {
    o = o || {};
    var hinweise = [], herkunft = {}, zaehler = {};
    function z(blatt, ref) { var b = zellen[blatt]; return b ? b[ref] : undefined; }
    function merke(pfad, blatt, ref) { herkunft[pfad] = blatt + '!' + ref; }
    function name(art, wert) {
      zaehler[art] = (zaehler[art] || 0) + 1;
      return o.namen === false || !text(wert) ? art + ' ' + zaehler[art] : text(wert);
    }
    var P = {};
    // Aufbau der Mappe: In V6.0 liegt die Übersicht MGMT vier Zeilen höher (Kosten Standortteam in Zeile 80 statt 84)
    var mgmtImp = 84, version = '6.1';
    for (var rm = 76; rm <= 92; rm++) if (text(z('MGMT', 'B' + rm)) === 'Kosten Standortteam') { mgmtImp = rm; version = rm === 80 ? '6.0' : '6.1'; }
    if (version === '6.0') hinweise.push('Mappe im Aufbau V6.0: mit excelVersion „6.0“ rechnen (Betriebstage je Schichtmodell, ohne Befund B3)');

    // Zeitraum und Projektjahre
    var sop = z('COCKPIT', 'D16'), eop = z('COCKPIT', 'D17');
    if (!sop || !eop) hinweise.push('COCKPIT: SOP oder EOP fehlt');
    P.zeitraum = { sop: sop, eop: eop }; merke('zeitraum.sop', 'COCKPIT', 'D16'); merke('zeitraum.eop', 'COCKPIT', 'D17');
    var j0 = sop ? +String(sop).slice(0, 4) : 0, j1 = eop ? +String(eop).slice(0, 4) : 0, jahre = [];
    for (var j = j0; j && j <= j1; j++) jahre.push(j);
    if (jahre.length > 10) hinweise.push('Mehr als 10 Projektjahre: die Mappe rechnet nur 10');

    // Sätze: Standard (COCKPIT M), je Kostenblock nur Abweichungen (N–T)
    P.saetze = { standard: {} };
    Object.keys(SATZ_ZEILE).forEach(function (f) { P.saetze.standard[f] = zahl(z('COCKPIT', 'M' + SATZ_ZEILE[f])) || 0; merke('saetze.standard.' + f, 'COCKPIT', 'M' + SATZ_ZEILE[f]); });
    Object.keys(BLOCK_SPALTE).forEach(function (b) {
      Object.keys(SATZ_ZEILE).forEach(function (f) {
        var ref = BLOCK_SPALTE[b] + SATZ_ZEILE[f], v = zahl(z('COCKPIT', ref));
        if (v !== null && Math.abs(v - P.saetze.standard[f]) > 1e-12) { (P.saetze[b] = P.saetze[b] || {})[f] = v; merke('saetze.' + b + '.' + f, 'COCKPIT', ref); }
      });
    });

    // Kalender (FTE_PROD Zeilen 6–15, Feiertage je Jahr aus den Stammdaten der Mappe) und Inflation (DB B36:C46)
    var k = { feiertage: {}, urlaub: zahl(z('FTE_PROD', 'K11')), freistellung: zahl(z('FTE_PROD', 'K12')), krankheit: zahl(z('FTE_PROD', 'K13')),
      stundenTag: zahl(z('FTE_PROD', 'K15')), kundenAT: zahl(z('COCKPIT', 'D19')), azSchicht: zahl(z('COCKPIT', 'D23')), inflation: {} };
    JAHR_SPALTEN.forEach(function (c) { var y = zahl(z('FTE_PROD', c + '6')); if (y && jahre.indexOf(y) >= 0) { k.feiertage[y] = zahl(z('FTE_PROD', c + '10')) || 0; merke('kalender.feiertage.' + y, 'FTE_PROD', c + '10'); } });
    for (var r = 37; r <= 46; r++) { var y2 = zahl(z('DB', 'B' + r)), p2 = zahl(z('DB', 'C' + r)); if (y2 && p2 !== null && jahre.indexOf(y2) >= 0) k.inflation[y2] = p2; }
    if (!Object.keys(k.feiertage).some(function (y) { return k.feiertage[y]; })) hinweise.push('Keine Feiertage in der Mappe: Bundesland fehlt (Befund B5)');
    var oh = { urlaub: zahl(z('FTE_OH', 'G11')), freistellung: zahl(z('FTE_OH', 'G12')), krankheit: zahl(z('FTE_OH', 'G13')), stundenTag: zahl(z('FTE_OH', 'G15')) }, ko = {};
    Object.keys(oh).forEach(function (f) { if (oh[f] !== null && oh[f] !== k[f]) ko[f] = oh[f]; });
    if (Object.keys(ko).length) { k.overhead = ko; merke('kalender.overhead', 'FTE_OH', 'G11:G15'); }
    P.kalender = k;

    // Lohn: Tarif und Steigerung je Lohngruppe aus den Zeilen der Funktionen, Sätze aus den Stammdaten der Mappe
    var L = { tarif: {}, steigerung: {}, steigerungStandard: zahl(z('COCKPIT', 'M17')) || 0, steigerungOverhead: zahl(z('COCKPIT', 'M18')) || 0,
      praemien: zahl(z('FTE_PROD', 'Y19')) || 0, svAG: zahl(z('FTE_PROD', 'Y20')) || 0, lohnnebengemeinkosten: zahl(z('FTE_PROD', 'Y21')) || 0 };
    var svOH = zahl(z('FTE_OH', 'U15'));
    if (svOH !== null && Math.abs(svOH - L.svAG) > 1e-9) hinweise.push('SV-AG im Overhead (' + svOH + ') weicht vom direkten Personal ab (' + L.svAG + '); übernommen ist der Satz des direkten Personals');
    P.lohn = L;

    // Schichtzonen und Schichtmodelle (SZ)
    var zonen = [], zuschl = {};
    for (var d = 0; d < 7; d++) { var t = []; for (var h = 0; h < 24; h++) t.push(z('SZ', buchstabe(3 + d) + (6 + h)) || null); zonen.push(t); }
    for (var r3 = 33; r3 <= 41; r3++) { var zn = z('SZ', 'K' + r3); if (zn) zuschl[zn] = zahl(z('SZ', 'L' + r3)) || 0; }
    P.schichtzonen = { zonen: zonen, zuschlaege: zuschl };
    P.schichtmodelle = []; var smId = {};
    MODELLE.forEach(function (m, i) {
      var n = text(z('SZ', m[0] + '5')); if (!n) return;
      var bel = [], c0 = spalte(m[1]);
      for (var d2 = 0; d2 < 7; d2++) { var tg = []; for (var h2 = 0; h2 < 24; h2++) tg.push(zahl(z('SZ', buchstabe(c0 + d2) + (6 + h2))) || 0); bel.push(tg); }
      var id = 'sm' + (i + 1); smId[n] = id;
      P.schichtmodelle.push({ id: id, name: n, belegung: bel, wochenKorrektur: zahl(z('SZ', m[2])) });
    });

    // Direktes Personal (FTE_PROD Zeilen 28–57)
    P.personal = []; var zeileId = {};
    for (var r4 = 28; r4 <= 57; r4++) {
      var lg = zahl(z('FTE_PROD', 'D' + r4)), fte = {}, hat = false;
      JAHR_SPALTEN.forEach(function (c, i) { var v = zahl(z('FTE_PROD', c + r4)); if (v !== null && jahre[i]) { fte[jahre[i]] = v; hat = hat || v !== 0; } });
      if (!hat) continue;   // Zeilen ohne FTE (auch mit Bezeichnung) tragen keine Kosten
      var sm = text(z('FTE_PROD', 'I' + r4)), id4 = 'p' + r4;
      if (lg === null) hinweise.push('FTE_PROD Zeile ' + r4 + ': Lohngruppe fehlt');
      if (sm && !smId[sm]) hinweise.push('FTE_PROD Zeile ' + r4 + ': Schichtmodell „' + sm + '“ nicht im Blatt SZ');
      var tarif = zahl(z('FTE_PROD', 'E' + r4));
      if (lg !== null && tarif !== null) {
        var alt = L.tarif[lg] && L.tarif[lg][j0];
        if (alt !== undefined && Math.abs(alt - tarif) > 1e-9) hinweise.push('Lohngruppe ' + lg + ': unterschiedlicher Tarif in den Zeilen von FTE_PROD');
        (L.tarif[lg] = L.tarif[lg] || {})[j0] = tarif; merke('lohn.tarif.' + lg, 'FTE_PROD', 'E' + r4);
        JAHR_SPALTEN.slice(1).forEach(function (c, i) { var v = zahl(z('FTE_PROD', c + (r4 + 34))); if (v !== null && jahre[i + 1]) (L.steigerung[lg] = L.steigerung[lg] || {})[jahre[i + 1]] = v; });
      }
      P.personal.push({ id: id4, name: name('Funktion', z('FTE_PROD', 'B' + r4)), lg: lg, zulage: zahl(z('FTE_PROD', 'F' + r4)) || 0, schichtmodell: smId[sm] || sm, fteNetto: fte });
      merke('personal.' + id4, 'FTE_PROD', 'B' + r4 + ':T' + r4); zeileId['FTE_PROD' + r4] = id4;
    }
    if (!Object.keys(L.steigerung).length) delete L.steigerung;

    // Overhead (FTE_OH Zeilen 20–29): Jahresgehalt, Zuschlag, FTE je Jahr
    P.overhead = [];
    for (var r5 = 20; r5 <= 29; r5++) {
      var geh = zahl(z('FTE_OH', 'C' + r5)); if (!geh) continue;
      var f5 = {}; OH_SPALTEN.forEach(function (c, i) { var v = zahl(z('FTE_OH', c + r5)); if (v !== null && jahre[i]) f5[jahre[i]] = v; });
      if (!Object.keys(f5).some(function (y) { return f5[y]; })) continue;
      var id5 = 'oh' + r5;
      P.overhead.push({ id: id5, name: name('Overhead', z('FTE_OH', 'B' + r5)), jahresgehalt: geh, zuschlag: zahl(z('FTE_OH', 'E' + r5)) || 0, fte: f5 });
      merke('overhead.' + id5, 'FTE_OH', 'B' + r5 + ':P' + r5); zeileId['FTE_OH' + r5] = id5;
    }

    // Investitionen (CAPEX Zeilen 7–56) und Kapital
    P.kapital = { zins: zahl(z('COCKPIT', 'M20')) || 0, roce: zahl(z('COCKPIT', 'M21')) || 0, wartung: zahl(z('COCKPIT', 'M22')) || 0 };
    if (zahl(z('CAPEX', 'L2')) !== null) P.kapital.gwgGrenze = zahl(z('CAPEX', 'L2'));
    P.capex = [];
    for (var r6 = 7; r6 <= 56; r6++) {
      var kat = text(z('CAPEX', 'C' + r6)), pr = zahl(z('CAPEX', 'E' + r6)); if (!kat || !pr) continue;
      var id6 = 'cx' + r6, cx = { id: id6, name: name('Investition', z('CAPEX', 'D' + r6)), kategorie: kat, preis: pr, menge: zahl(z('CAPEX', 'F' + r6)) || 0,
        vonJahr: zahl(z('CAPEX', 'G' + r6)), bisJahr: zahl(z('CAPEX', 'H' + r6)), zinsen: ja(z('CAPEX', 'N' + r6)) };
      if (zahl(z('CAPEX', 'L' + r6))) cx.restwert = zahl(z('CAPEX', 'L' + r6));
      P.capex.push(cx); merke('capex.' + id6, 'CAPEX', 'C' + r6 + ':N' + r6); zeileId['CAPEX' + r6] = id6;
    }

    // Monatspositionen: OPEX (Leasing 7–26, Verbräuche 35–104), FREMD 8–27, MIETE 8–20 und 28–40 (Nebenkosten), SOPRO 7–26
    P.positionen = [];
    function pos(blatt, r0, r1, f) {
      for (var rr = r0; rr <= r1; rr++) { var p = f(rr); if (!p) continue; P.positionen.push(p); merke('positionen.' + p.id, blatt, 'A' + rr + ':F' + rr); zeileId[blatt + rr] = p.id; }
    }
    pos('OPEX', 7, 26, function (rr) { if (!text(z('OPEX', 'B' + rr)) || !zahl(z('OPEX', 'E' + rr))) return null;
      return { id: 'op' + rr, block: 'opex', art: 'leasing', name: name('Leasing', z('OPEX', 'C' + rr)), preisMonat: zahl(z('OPEX', 'E' + rr)), menge: zahl(z('OPEX', 'F' + rr)) || 0 }; });
    pos('OPEX', 35, 104, function (rr) { if (!text(z('OPEX', 'B' + rr)) || !zahl(z('OPEX', 'E' + rr))) return null;
      return { id: 'op' + rr, block: 'opex', art: 'verbrauch', name: name('Verbrauch', z('OPEX', 'C' + rr)), preisMonat: zahl(z('OPEX', 'E' + rr)), menge: zahl(z('OPEX', 'F' + rr)) || 0, inflation: ja(z('OPEX', 'A' + rr)) }; });
    pos('FREMD', 8, 27, function (rr) { if (!text(z('FREMD', 'C' + rr)) || !zahl(z('FREMD', 'D' + rr))) return null;
      return { id: 'fr' + rr, block: 'fremd', name: name('Fremdleistung', z('FREMD', 'C' + rr)), preisMonat: zahl(z('FREMD', 'D' + rr)), menge: zahl(z('FREMD', 'E' + rr)) || 0, inflation: ja(z('FREMD', 'A' + rr)) }; });
    [[8, 20, 'Fläche'], [28, 40, 'Nebenkosten']].forEach(function (m) {
      pos('MIETE', m[0], m[1], function (rr) { var fl = zahl(z('MIETE', 'D' + rr)), satz = zahl(z('MIETE', 'E' + rr)); if (!fl || !satz) return null;
        return { id: 'mi' + rr, block: 'miete', name: name(m[2], z('MIETE', 'C' + rr)), preisMonat: fl * satz, menge: 1, inflation: ja(z('MIETE', 'F' + rr)) }; });
    });
    pos('SOPRO', 7, 26, function (rr) { if (!text(z('SOPRO', 'B' + rr)) || !zahl(z('SOPRO', 'E' + rr))) return null;
      return { id: 'sp' + rr, block: 'sopro', name: name('Sonderprozess', z('SOPRO', 'C' + rr)), preisMonat: zahl(z('SOPRO', 'E' + rr)), menge: zahl(z('SOPRO', 'F' + rr)) || 0 }; });

    // Implementierung: Projektierungsmonate, Umlage, Team (IMP_FTE: Standortteam 8–17 Overhead, 18–47 direktes Personal, Anlaufteam 48–62)
    var um = text(z('COCKPIT', 'D24'));
    P.implementierung = { monate: zahl(z('COCKPIT', 'D15')) || 0, umlage: um === 'Laufzeit' ? 'laufzeit' : 'jahr1', team: [] };
    [['opex', 'IMP_OPEX', 'J4'], ['miete', 'IMP_MIETE', 'I4']].forEach(function (m) {
      var v = zahl(z(m[1], m[2]));
      if (v !== null && v !== P.implementierung.monate) { (P.implementierung.monateBlock = P.implementierung.monateBlock || {})[m[0]] = v; merke('implementierung.monateBlock.' + m[0], m[1], m[2]); }
    });
    // Monate je Position (IMP_OPEX Spalte G, IMP_MIETE Spalte F) über die Verweise der IMP-Blätter, ohne Verweise nach Vorlage.
    // Eine Quellzeile, auf die keine IMP-Zeile verweist (Zeilen gelöscht), läuft in der Projektierungsphase nicht mit.
    var V = zellen._VERWEISE, impMon = {}, impAnz = {}, impZelle = {};
    function impZeile(blatt, r, quelle, sp) {
      var m = zahl(z(blatt, sp + r)); if (m === null) return;
      impMon[quelle] = (impMon[quelle] || 0) + m; impAnz[quelle] = (impAnz[quelle] || 0) + 1; impZelle[quelle] = blatt + '!' + sp + r;
    }
    if (V) Object.keys(V).forEach(function (k) {
      var a = k.split('!'), q = V[k].split('!');
      if (a[0] === 'IMP_OPEX' && q[0] === 'OPEX') impZeile('IMP_OPEX', a[1], 'OPEX' + q[1], 'G');
      if (a[0] === 'IMP_MIETE' && q[0] === 'MIETE') impZeile('IMP_MIETE', a[1], 'MIETE' + q[1], 'F');
    });
    else {
      for (var ri = 7; ri <= 26; ri++) impZeile('IMP_OPEX', ri, 'OPEX' + ri, 'G');
      for (ri = 33; ri <= 102; ri++) impZeile('IMP_OPEX', ri, 'OPEX' + (ri + 2), 'G');
      for (ri = 7; ri <= 19; ri++) impZeile('IMP_MIETE', ri, 'MIETE' + (ri + 1), 'F');
      for (ri = 26; ri <= 38; ri++) impZeile('IMP_MIETE', ri, 'MIETE' + (ri + 2), 'F');
    }
    if (V || Object.keys(impMon).length) {
      var ohneImp = [];
      P.positionen.forEach(function (p) {
        if (p.block !== 'opex' && p.block !== 'miete') return;
        var q = (p.block === 'opex' ? 'OPEX' : 'MIETE') + p.id.slice(2), mbk = (P.implementierung.monateBlock || {})[p.block];
        var mb = mbk !== undefined ? mbk : P.implementierung.monate, m = impMon[q] || 0;
        if (impAnz[q] > 1) hinweise.push(q.replace(/(\d+)$/, '!$1') + ': ' + impAnz[q] + ' IMP-Zeilen verweisen darauf, Monate addiert');
        if (m === mb) return;
        if (m > mb) { hinweise.push(p.name + ': ' + m + ' Monate in der Projektierungsphase, länger als ' + mb + ', nicht übernommen'); return; }
        p.vorlaufMonate = m; if (impZelle[q]) merke('positionen.' + p.id + '.vorlaufMonate', impZelle[q].split('!')[0], impZelle[q].split('!')[1]);
        if (!impAnz[q]) ohneImp.push(q.replace(/^\D+/, ''));
      });
      if (ohneImp.length) hinweise.push('Projektierungsphase: keine IMP-Zeile verweist auf ' + ohneImp.length + ' Positionen (Zeilen ' + ohneImp.join(', ') + '), Vorlauf 0');
    }

    // Standortteam: Zeilen mit Verweis auf eine Funktion (FTE_OH/FTE_PROD), danach 15 Zeilen Anlaufteam mit eigenem Stundensatz
    var letzte = 0;
    if (V) Object.keys(V).forEach(function (k) { var a = k.split('!'); if (a[0] === 'IMP_FTE') letzte = Math.max(letzte, +a[1]); });
    var anlauf = letzte ? letzte + 1 : 48;
    for (var r7 = 8; r7 < anlauf + 15; r7++) {
      var mw = zahl(z('IMP_FTE', 'E' + r7)); if (!mw) continue;
      var tm = { name: name('Teammitglied', z('IMP_FTE', 'C' + r7)), team: r7 < anlauf ? 'standort' : 'anlauf', mannwochen: mw, wochenstunden: zahl(z('IMP_FTE', 'F' + r7)) };
      var ziel = V ? V['IMP_FTE!' + r7] : (r7 < 18 ? 'FTE_OH!' + (r7 + 12) : r7 < 48 ? 'FTE_PROD!' + (r7 + 10) : null);
      if (ziel) {
        var fid = zeileId[ziel.replace('!', '')];
        if (fid) tm.funktion = fid; else { tm.stundensatz = zahl(z('IMP_FTE', 'G' + r7)) || 0; hinweise.push('IMP_FTE Zeile ' + r7 + ': Funktion ohne Eingabe in FTE_PROD/FTE_OH, Selbstkosten aus der Mappe übernommen'); }
        if (/^FTE_PROD/.test(ziel)) delete tm.wochenstunden;   // Wochenstunden des direkten Personals folgen dem Kalender (COCKPIT!D21 × 5)
      } else tm.stundensatz = zahl(z('IMP_FTE', 'G' + r7)) || 0;
      P.implementierung.team.push(tm); merke('implementierung.team.' + (P.implementierung.team.length - 1), 'IMP_FTE', 'C' + r7 + ':G' + r7);
    }
    if (!P.implementierung.team.length) delete P.implementierung.team;

    // Preisbausteine (PREISE Zeilen 6–65, Mengen je Jahr C–L) und Verteilung (CBD: BB Anteil fix, BE–DL Anteil je Preis 1–60)
    var pbId = {}, genutzt = {};
    function anteile(r) {
      var a = {}, s = 0;
      for (var i = 0; i < 60; i++) { var v = zahl(z('CBD', buchstabe(spalte('BE') + i) + r)); if (v) { a[i] = v; s += v; genutzt[i] = 1; } }
      return s ? a : null;
    }
    var vt = {}, roh = {};
    CBD.forEach(function (m) { for (var rr = m[1]; rr <= m[2]; rr++) { var a = anteile(m[3] + rr - m[1]); if (a) roh[m[0] + rr] = { a: a, fix: zahl(z('CBD', 'BB' + (m[3] + rr - m[1]))) || 0, zeile: m[3] + rr - m[1] }; } });
    var imp = [];
    // Gewichte: Laufzeitkosten der Implementierung je Zeile (MGMT Spalte P ab „Kosten Standortteam“: V6.1 Zeile 84, V6.0 Zeile 80)
    for (var r8 = CBD_IMP[0]; r8 <= CBD_IMP[1]; r8++) { var a8 = anteile(r8); if (a8) imp.push({ a: a8, fix: zahl(z('CBD', 'BB' + r8)) || 0, gewicht: zahl(z('MGMT', 'P' + (mgmtImp + r8 - CBD_IMP[0]))) || 0 }); }
    P.preise = [];
    for (var r9 = 6; r9 <= 65; r9++) {
      var i9 = r9 - 6, mg = {}, hatM = false;
      MENGE_SPALTEN.forEach(function (c, i) { var v = zahl(z('PREISE', c + r9)); if (v !== null && jahre[i]) { mg[jahre[i]] = v; hatM = hatM || v !== 0; } });
      if (!hatM && !genutzt[i9]) continue;
      var id9 = 'pb' + (i9 + 1); pbId[i9] = id9;
      var pb = { id: id9, name: name('Preisbaustein', z('PREISE', 'A' + r9)), mengen: mg };
      if (text(z('PREISE', 'B' + r9)) && o.namen !== false) pb.einheit = text(z('PREISE', 'B' + r9));
      if (!hatM) hinweise.push('Preis ' + (i9 + 1) + ' hat Kosten aus der Verteilung, aber keine Menge');
      // Von Hand überschriebener Preis (PREISE Spalte S): als Preis von Hand mit Begründung; fix/variabel (T, U) nur melden
      ['S', 'T', 'U'].forEach(function (c) {
        var f = (zellen._FORMELN || {})['PREISE!' + c + r9], v = zahl(z('PREISE', c + r9));
        if (!f) return;
        if (c === 'S' && v !== null) {
          pb.preisVonHand = v; pb.begruendung = 'In der Mappe von Hand gesetzt (' + f + ')'; merke('preise.' + id9 + '.preisVonHand', 'PREISE', 'S' + r9);
          hinweise.push('PREISE!S' + r9 + ': Preis in der Mappe überschrieben (' + f + '), als Preis von Hand übernommen');
        } else hinweise.push('PREISE!' + c + r9 + ': Preis in der Mappe überschrieben (' + f + '), der Kern rechnet ihn aus Kosten und Menge');
      });
      P.preise.push(pb); merke('preise.' + id9, 'PREISE', 'A' + r9 + ':L' + r9);
    }
    function alsAnteile(a) { var o2 = {}; Object.keys(a).forEach(function (i) { o2[pbId[i]] = a[i]; }); return o2; }
    Object.keys(roh).forEach(function (key) {
      var id = zeileId[key], x = roh[key];
      if (!id) { hinweise.push('CBD Zeile ' + x.zeile + ': verteilt, aber ohne Kosten in der Eingabe (' + key + ')'); return; }
      vt[id] = { fix: x.fix, anteile: alsAnteile(x.a) }; merke('verteilung.' + id, 'CBD', 'BB' + x.zeile + ':DL' + x.zeile);
    });
    if (imp.length) {
      // Der Kern führt die Implementierung als einen Kostenträger: Zeilen mit Kosten gewichtet zusammenfassen
      var gs = imp.reduce(function (s, x) { return s + x.gewicht; }, 0), A = {}, fx = 0;
      imp.forEach(function (x) { var w = gs ? x.gewicht / gs : 1 / imp.length; fx += x.fix * w; Object.keys(x.a).forEach(function (i) { A[i] = (A[i] || 0) + x.a[i] * w; }); });
      fx = Math.min(1, Math.max(0, fx));   // Rundung der gewichteten Summe
      var gleich = imp.every(function (x) { return JSON.stringify(x.a) === JSON.stringify(imp[0].a) && x.fix === imp[0].fix; });
      if (!gleich) hinweise.push('Implementierung: Zeilen im CBD unterschiedlich verteilt, nach Kosten gewichtet zusammengefasst');
      vt.implementierung = { fix: fx, anteile: alsAnteile(A) }; merke('verteilung.implementierung', 'CBD', 'BB268:DL272');
    }
    P.verteilung = vt;

    // Angebotswährung (OtO)
    var w = text(z('OtO', 'D14'));
    if (w && w !== 'EUR') { P.angebot = { waehrung: w, kurs: zahl(z('OtO', 'D15')) }; merke('angebot', 'OtO', 'D14:D15'); }

    return { projekt: P, hinweise: hinweise, herkunft: herkunft, version: version };
  }

  var API = { importiere: importiere, CBD: CBD };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PZIMPORT = API;
})(typeof window !== 'undefined' ? window : this);
