/* Rechenkern der Kalkulation. Reine Funktionen ohne Oberfläche; Browser: window.PZKALK, Node: require.
 * Standard ist die Kostenträger-Stückkostenrechnung nach docs/ENTSCHEIDUNGEN.md (09.12.2026). Der Excel-Modus bildet die
 * Vorlage LOG_KALKULATIONSTOOL V6.1 nach und dient nur der Abnahme.
 * Spezifikation: docs/KONZEPT-RECHENKERN.md (Abschnitt 3 Datenmodell, 4 Rechenregeln, 5 Preisbaustein-Modell)
 *
 *   pruefe(P)           Eingabeprüfung → { fehler: [], hinweise: [] }. Fehler sperren das Ergebnis.
 *   rechne(P, o)        P = Projekt der Kalkulation, o = { excel: true } rechnet wie die V6.1;
 *                       o.excelVersion = '6.0' rechnet wie eine V6.0 (Schichtmodelle ohne Befund B3), Standard '6.1';
 *                       o.mengen = { Preisbaustein: Faktor | { Jahr: Menge } } rechnet zusätzlich die Kosten bei diesen Mengen (R.szenario)
 *                       → { jahre, monate, laufzeitMonate, kalender, schicht, personal (eigen und fremd), overhead, capex, positionen,
 *                           implementierung, bloecke, gv, kostentraeger, laufzeitumsatz, ueberleitung, cbd, szenario, preise, hinweise,
 *                           fehler: [], gesperrt: false }
 *                       R.umlauf: Forderungen, Verbindlichkeiten und Zinsen aus Zahlungszielen je Monat (kapital.umlauf, Nr. 73), sonst null
 *                       Bei Eingabefehlern nur { gesperrt: true, fehler, hinweise }.
 *   zeitachse(sop, eop, excel) Projektjahre und Monate je Jahr (wie MGMT Zeile 40/42)
 *   schichtmodell(m, zonenSaetze, o)   Kennzahlen eines Schichtmodells aus der Belegung 7 Tage × 24 Stunden
 *   zuschlag(kosten, s) Preisbildung im Hundert: Umsatz = Kosten / (1 − Gewinn − Risiko − Umlagen), Verhandlung = Umsatz / (1 − v) − Umsatz
 *
 * Alle Beträge in Euro je Projektjahr (Teiljahre anteilig nach Monaten). Gerundet werden nur die Preise (auf Cent).
 */
(function (root) {
  'use strict';
  var ST = root.PZKALKST || (typeof require !== 'undefined' ? require('./staffel.js') : null);
  var KZ = root.PZKALKKZ || (typeof require !== 'undefined' ? require('./kosten-zusatz.js') : null);
  var KM = root.PZKALKKM || (typeof require !== 'undefined' ? require('./kilometer.js') : null);

  var BLOECKE = ['personal', 'fremdpersonal', 'capex', 'opex', 'fremd', 'miete', 'sopro', 'implementierung'];
  var SATZ_FELDER = ['gewinn', 'risiko', 'hv', 'bu', 'nl', 'verhandlung'];
  // Bezahlte Krankheitstage je Mitarbeiter und Jahr, wenn das Projekt keine angibt: Krankenstand 2025 rund 5 % (TK 18,5, DAK 5,4 %),
  // im Lager höher; bis 16.12.2026 waren es 10 Tage. Je Land prüfen (europaweite Kalkulation)
  var KRANK_VORGABE = 15;
  var ARTEN = ['stueck', 'stunde', 'monat', 'jahr', 'einmal', 'aufwand'];
  var STATUS = ['plan', 'abruf', 'unverbindlich'];
  var REGELN = ['festpreis', 'jahr', 'gleitklausel', 'kunde'];
  var VERRECHNUNG = ['einmalpreis', 'umlage', 'kombination', 'keine'];   // kombination: Anteil als Einmalpreis, Rest in die laufenden Preise (Nr. 71)
  var POS_BLOECKE = ['opex', 'fremd', 'miete', 'sopro'];
  var OPEX_ARTEN = ['leasing', 'verbrauch'];   // Leasing geht in den OtO-Wert „Leasing p. a.“, Verbräuche nicht
  var HERKUNFT = ['eigen', 'fremd'];
  // Bedarf je Funktion des eigenen Personals (ENTSCHEIDUNGEN Abschnitt N): woher die Brutto-FTE kommen
  //   pzt      Übernahme aus dem Prozesszeitentool (Abdeckungsrechnung), Arbeitszeit und Ausfall je Kopf von dort
  //   brutto   Brutto-FTE von Hand (Köpfe auf der Gehaltsliste); FTE netto je Tag nur zur Gegenprobe
  //   netto    FTE netto je Tag × (1 + Bruttofaktor aus Schichtmodell und Kalender)
  //   stunden  Einsatzstunden je Jahr ÷ produktive Stunden je Kopf
  var BEDARF = ['pzt', 'brutto', 'netto', 'stunden'];
  // Pause (Nr. 58): Das Prozesszeitentool liefert Arbeitsstunden ohne Pause und daneben die Pausenstunden. Ob die Pause bezahlt wird, regelt
  // der Tarif und damit die Kalkulation: unbezahlt (ohne Angabe), bezahlt mit Schichtzuschlag oder bezahlt ohne Schichtzuschlag.
  var PAUSE = ['unbezahlt', 'bezahlt', 'bezahltOhneZuschlag'];
  // Gegenprobe bei Brutto-FTE von Hand: Abweichung des Bruttofaktors (Brutto ÷ Netto − 1) vom Bruttofaktor aus Schichtmodell und Kalender,
  // ab der ein Hinweis kommt (offener Wert, OFFENE-PUNKTE)
  var GEGENPROBE_TOLERANZ = 0.10;
  var SPITZE_ARTEN = ['fremd', 'ueberstunden', 'befristet'];   // Abdeckung der Saisonspitze (Nr. 32), Vorgabe fremd
  var SPITZE_VORGABE = { art: 'fremd', zuschlag: 0.25, grenzeUeberstunden: 0.2 };
  var AUSWEIS = ['selbstkosten', 'kundensaetze'];
  var KOSTENARTEN = { personal: 'Personal', fremdpersonal: 'Fremdpersonal', capex: 'Investitionen', opex: 'Betriebskosten', fremd: 'Fremdleistung',
    miete: 'Miete', sopro: 'Sonderprozesse', implementierung: 'Implementierung' };
  var EINHEIT_RESSOURCE = { personal: 'FTE', overhead: 'FTE', fremdpersonal: 'Stunden', capex: 'Stück', position: 'Menge', implementierung: '', kapitalbindung: '' };

  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : (d === undefined ? 0 : d); }
  function sum(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s; }
  function jahresWert(m, j, d) { if (m === null || m === undefined) return d; if (typeof m === 'number') return m; return m[j] !== undefined ? m[j] : d; }
  // Genutzte Lohngruppen ohne Stundenlohn (0 €/h im Startjahr oder ein späterer Jahrestarif 0): Das Personal wäre kostenlos gerechnet
  function lohnFehlt(P, jahre) {
    var T = (P.lohn || {}).tarif || {}, je = {}, aus = [];
    (P.personal || []).forEach(function (f) { if (f.herkunft !== 'fremd' && f.lg !== undefined && f.lg !== null) (je[f.lg] = je[f.lg] || []).push(f.name || f.id); });
    Object.keys(je).forEach(function (lg) {
      var ab = jahre.filter(function (j, i) { return i === 0 ? !(jahresWert(T[lg], j, 0) > 0) : !!T[lg] && typeof T[lg] === 'object' && T[lg][j] === 0; });
      if (ab.length) aus.push({ lg: lg, text: 'Lohngruppe ' + lg + ' ohne Stundenlohn (0 €/h, ' + ab.join(', ') + '): ' + je[lg].join(', ') });
    });
    return aus;
  }
  // Rote Zeilen der Überleitung ohne Betrag: sperren die Freigabe, die Rechnung läuft weiter
  function lohnZeilen(P, jahre, ctx) {
    return ctx.excel ? [] : lohnFehlt(P, jahre).map(function (t) { return { text: t.text, betrag: 0, ebita: 0, ampel: 'rot', art: 'tarif', lg: t.lg, begruendung: '' }; });
  }
  function sperrGrund(rot) {
    return rot.every(function (z) { return z.art === 'tarif'; }) ? rot[0].text : rot.length + (rot.length === 1 ? ' rote Zeile' : ' rote Zeilen') + ' in der Überleitung';
  }
  function istSchaltjahr(j) { return (j % 4 === 0 && j % 100 !== 0) || j % 400 === 0; }
  function tageImJahr(j) { return istSchaltjahr(j) ? 366 : 365; }
  function datum(s) { var p = String(s).slice(0, 10).split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); }
  function tageZwischen(a, b) { return Math.round((b - a) / 864e5); }
  function rundeAb(v, d) { var f = Math.pow(10, d); return Math.floor(v * f + 1e-9) / f; }
  function rundeAuf(v, d) { var f = Math.pow(10, d); return Math.ceil(v * f - 1e-9) / f; }
  function rundeStellen(v, d) { var f = Math.pow(10, d); return (v < 0 ? -1 : 1) * Math.round(Math.abs(v) * f + 1e-7) / f; }
  // Rundung eines Preises (KALK-34): kaufmännisch, auf Wunsch immer auf oder immer ab
  var RUNDUNG = ['auf', 'ab'];
  function rundePreis(v, d, art) {
    if (RUNDUNG.indexOf(art) < 0) return rundeStellen(v, d);
    var f = Math.pow(10, d), x = v * f;
    return (art === 'auf' ? Math.ceil(x - 1e-7) : Math.floor(x + 1e-7)) / f;
  }
  function pct(v) { return (v * 100).toFixed(1).replace('.', ',') + ' %'; }
  function byId(l, id) { for (var i = 0; i < (l || []).length; i++) if (l[i].id === id) return l[i]; return null; }
  function erster(m) { var k = Object.keys(m); for (var i = 0; i < k.length; i++) if (m[k[i]] !== null) return m[k[i]]; return null; }

  // Jahreswert mit der Regel „wie Vorjahr“ (nicht im Excel-Modus): fehlt ein Jahr in einer Jahresliste, gilt der letzte Wert davor
  function wertJahr(ctx, m, j, d, label) {
    if (ctx.excel || m === null || m === undefined || typeof m !== 'object' || m[j] !== undefined) return jahresWert(m, j, d);
    var js = ctx.jahre;
    for (var k = js.indexOf(j) - 1; k >= 0; k--) {
      if (m[js[k]] !== undefined) {
        if (label) { var l = ctx.vorjahr[label] = ctx.vorjahr[label] || []; if (l.indexOf(j) < 0) l.push(j); }
        return m[js[k]];
      }
    }
    return d;
  }

  // Dieselbe Regel ohne Meldung, für abgeleitete Werte (die Eingabe selbst meldet der Hauptweg)
  // Heutiges Datum in Ortszeit; toISOString nennt kurz nach Mitternacht noch den Vortag
  function heute(d) { d = d || new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  function wieVorjahr(m, j, jahre, d) { return wertJahr({ jahre: jahre, vorjahr: {} }, m, j, d); }

  // Wochenendtage eines Jahres (Samstage + Sonntage), statt der Stammdatentabelle DB!AA8
  var WOCHENENDTAGE = {};   // je Jahr einmal gezählt: Risikoansicht und Simulation rechnen den Kalender viele Male
  function wochenendtage(j) {
    if (WOCHENENDTAGE[j] !== undefined) return WOCHENENDTAGE[j];
    var n = 0, d = new Date(Date.UTC(j, 0, 1));
    while (d.getUTCFullYear() === j) { var w = d.getUTCDay(); if (w === 0 || w === 6) n++; d.setUTCDate(d.getUTCDate() + 1); }
    return (WOCHENENDTAGE[j] = n);
  }

  // Projektjahre und Monate je Jahr. Wie MGMT!E42: erstes Jahr auf eine Nachkommastelle abgerundet, letztes aufgerundet.
  // excel: Liegt das Projekt in einem Jahr, zählt die V6.1 bis zum 31.12. statt bis zum Ende (Befund B13, Fall D2).
  function zeitachse(sop, eop, excel) {
    var a = datum(sop), e = datum(eop), j0 = a.getUTCFullYear(), j1 = e.getUTCFullYear(), jahre = [], monate = {};
    for (var j = j0; j <= j1; j++) {
      jahre.push(j);
      var von = j === j0 ? a : new Date(Date.UTC(j, 0, 1)), bis = j === j1 && !(excel && j === j0) ? e : new Date(Date.UTC(j, 11, 31));
      var m = (tageZwischen(von, bis) + 1) / tageImJahr(j) * 12;
      monate[j] = j === j0 ? rundeAb(m, 1) : (j === j1 ? rundeAuf(m, 1) : 12);
    }
    return { jahre: jahre, monate: monate, laufzeitMonate: sum(jahre.map(function (x) { return monate[x]; })) };
  }

  // Preisbildung im Hundert (alle Blätter der Mappe rechnen so)
  function zuschlag(kosten, s) {
    var g = num(s.gewinn), r = num(s.risiko), u = num(s.hv) + num(s.bu) + num(s.nl), v = num(s.verhandlung);
    var basis = kosten / (1 - g - r - u);
    return { kosten: kosten, gewinn: basis * g, risiko: basis * r, umlagen: basis * u, hv: basis * num(s.hv), bu: basis * num(s.bu), nl: basis * num(s.nl), ohneRisiko: kosten / (1 - g - u),
      umsatzOhneV: basis, verhandlung: basis / (1 - v) - basis, umsatzMitV: basis / (1 - v) };
  }
  // Sätze im Jahr j (Nr. 26): Übersteuerung der Kostenposition (eigen), dann des Kostenblocks, dann der Standard. Jeder Satz ist eine
  // Zahl oder je Jahr; ein Jahr ohne Wert fällt auf die nächste Stufe (wie die Jahresköpfe in OPEX, FREMD und MIETE der Mappe).
  // handling = Aufschlag auf die Kosten (Durchlaufposten „Kosten + x %“): Preis = Kosten × (1 + handling). Die Umlagen bleiben, Risiko
  // und Verhandlung sind 0, der Gewinn ist der Rest und kann negativ sein. Gibt die Position Gewinn, Risiko oder Verhandlung selbst
  // vor, gilt das Handling des Blocks für sie nicht.
  var MARGEN = ['gewinn', 'risiko', 'verhandlung'];
  function satzWert(stufen, f, j) {
    for (var i = 0; i < stufen.length; i++) { var v = jahresWert(stufen[i][f], j, undefined); if (typeof v === 'number') return v; }
    return undefined;
  }
  // Abrechnung nach Ist-Kosten (Nr. 102): steht neben dem Handling, das gilt
  function istKosten(eigen, ab, j) { return (typeof jahresWert(eigen.handling, j, undefined) === 'number' ? eigen : ab).istkosten === true; }
  function handlingVon(eigen, ab, j) {
    var h = jahresWert(eigen.handling, j, undefined);
    if (typeof h === 'number') return h;
    if (MARGEN.some(function (f) { return eigen[f] !== undefined && eigen[f] !== null; })) return undefined;
    h = jahresWert(ab.handling, j, undefined);
    return typeof h === 'number' ? h : undefined;
  }
  function saetze(P, block, j, eigen) {
    var S = P.saetze || {}, ab = S[block] || {}, st = block === 'standard' ? {} : S.standard || {}, e = eigen || {}, stufen = [e, ab, st], s = {};
    SATZ_FELDER.forEach(function (f) { s[f] = num(satzWert(stufen, f, j)); });
    var h = handlingVon(e, ab, j);
    if (h !== undefined) {
      s.risiko = 0; s.verhandlung = 0; s.gewinn = h / (1 + h) - s.hv - s.bu - s.nl; s.handling = h; s.istkosten = istKosten(e, ab, j);
    }
    return s;
  }
  function saetzeX(P, x, j) { return saetze(P, x.block, j, x.saetze); }

  // Kalender je Jahr: Anwesenheit, produktive Stunden, Quote der bezahlten Abwesenheit (FTE_PROD K8–K23)
  function kalender(P, jahre, ctx) {
    var k = P.kalender || {}, out = {};
    jahre.forEach(function (j) {
      var tage = tageImJahr(j), we = wochenendtage(j), ft = num(wertJahr(ctx, k.feiertage, j, 0, 'Feiertage'));
      var u = num(k.urlaub, 30), f = num(k.freistellung, 0), kr = num(k.krankheit, KRANK_VORGABE), hTag = num(k.stundenTag, 8);
      var anw = tage - we - ft - u - f - kr;
      out[j] = { tage: tage, wochenende: we, feiertage: ft, anwesenheit: anw, prodStunden: anw * hTag, quoteBezahlteAbwesenheit: (ft + u + f + kr) / anw };
    });
    return out;
  }

  // Höchstsätze steuerfreier Zuschläge nach § 3b EStG für eine Stunde der Regelwoche (d: 0 = Montag … 6 = Sonntag, t: Stunde), Anteil
  // vom Grundlohn. Nacht 20–6 Uhr 25 %, 0–4 Uhr 40 %, wenn die Arbeit vor 0 Uhr begann; Sonntag 50 %, auch 0–4 Uhr am Montag bei Beginn
  // am Sonntag; Nacht- und Sonntagssatz addieren sich. weiter: Stunde 23 des Vortags ist belegt. Die Regelwoche kennt keine Feiertage.
  function hoechstsatz3b(d, t, weiter) {
    var nacht = t >= 20 || t < 6 ? (t < 4 && weiter ? 0.40 : 0.25) : 0;
    return nacht + (d === 6 || (d === 0 && t < 4 && weiter) ? 0.50 : 0);
  }
  var SV_GRENZE_STUNDE = 25;   // § 1 Abs. 1 Nr. 1 SvEV: steuerfreie Zuschläge beitragsfrei bis zu einem Grundlohn von 25 € je Stunde

  // Schichtmodell aus der Belegung (7 Tage × 24 Stunden, Werte 0/1 oder Anteile) und Zuschlagszonen (SZ-Blatt).
  // steuerfrei: gewichteter steuerfreier Anteil des Zuschlags vom Grundlohn, je Stunde der kleinere Wert aus dem Zuschlag der Zone und
  // dem Höchstsatz nach § 3b EStG; zonen.steuerfrei übersteuert je Zone (z. B. wenn der Tarifvertrag die Nachtzeit anders legt)
  function schichtmodell(m, zonen, o) {
    o = o || {};
    var az = num(o.azSchicht, 8), kundenAT = num(o.kundenAT, 250), stdTag = [], schTag = [], h = 0, jeZone = {}, sf = 0;
    var zs = (zonen || {}).zuschlaege || {}, sfZone = (zonen || {}).steuerfrei || {};
    for (var d = 0; d < 7; d++) {
      var s = 0, weiter = num(m.belegung[(d + 6) % 7][23]) > 0;
      for (var t = 0; t < 24; t++) {
        var b = num(m.belegung[d][t]); s += b;
        var z = zonen && zonen.zonen ? zonen.zonen[d][t] : null;
        if (z) {
          jeZone[z] = (jeZone[z] || 0) + b;
          sf += b * Math.min(num(zs[z]), typeof sfZone[z] === 'number' ? sfZone[z] : hoechstsatz3b(d, t, weiter));
        }
      }
      // Ein belegter Tag hat mindestens eine Schicht (R3): sonst ergäben kurze Tage 0 Schichten, 0 Leistungsstunden und 0 € Personal.
      // Excel-Modus rundet wie die Mappe.
      stdTag.push(s); schTag.push(o.excel || !(s > 0) ? Math.round(s / az) : Math.max(1, Math.round(s / az))); h += s;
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
      aktiveTage: aktiveTage, wochen: wochen, leistungsstunden: leistung, zuschlag: zuschl, steuerfrei: h ? sf / h : 0, warnung: wochen < 48 && !m.wochenKorrektur ? 'Arbeitswochen unter 48: Korrektur eintragen' : '' };
  }
  function bruttofaktor(sm, verfuegbar) { return verfuegbar ? sm.leistungsstunden / verfuegbar - 1 : 0; }
  function hatWert(v) {
    if (typeof v === 'number') return isFinite(v);
    return !!v && typeof v === 'object' && Object.keys(v).some(function (k) { return typeof v[k] === 'number' && isFinite(v[k]); });
  }
  // Bedarf einer Funktion: ausdrücklich gewählt oder aus den vorhandenen Werten (ältere Akten). Im Excel-Modus immer netto wie die V6.1.
  function bedarfVon(f, ctx) {
    if (ctx && ctx.excel) return 'netto';
    if (BEDARF.indexOf(f.bedarf) >= 0) return f.bedarf;
    if (hatWert(f.fteBrutto)) return f.pzt || f.quelleFte === 'prozesszeitentool' ? 'pzt' : 'brutto';
    if (!hatWert(f.fteNetto) && hatWert(f.stunden)) return 'stunden';
    return 'netto';
  }
  // Leistungsstunden je Platz und Jahr für den Bruttofaktor: aus dem Schichtmodell, ohne Schichtmodell Kunden-Arbeitstage × Stunden je Tag
  function leistungJePlatz(P, sm, ctx) {
    if (sm) return sm.leistungsstunden;
    if (ctx.excel) return null;
    var k = P.kalender || {}, at = num(k.kundenAT, 0), h = num(k.stundenTag, 8);
    return at > 0 && h > 0 ? at * h : null;
  }
  // Kalender einer Funktion im Jahr j: produktive Stunden je Kopf und Quote der bezahlten Abwesenheit. Funktionen aus dem
  // Prozesszeitentool rechnen mit dessen Arbeitszeit und Ausfall je Kopf (arbeitszeit, Ganzjahr), alle anderen mit dem Kalender der Kalkulation.
  function kalenderZeile(f, j, kal, modus, ctx) {
    var a = modus === 'pzt' && !ctx.excel && f.arbeitszeit && typeof f.arbeitszeit === 'object' ? f.arbeitszeit[j] : null;
    if (a && num(a.anwesenheit) > 0 && num(a.soll) >= num(a.anwesenheit)) {
      var an = num(a.anwesenheit);
      return { prodStunden: an, quote: (num(a.soll) - an) / an, quelle: 'prozesszeitentool', anwesenheitZeitraum: num(a.anwesenheitZeitraum) > 0 ? num(a.anwesenheitZeitraum) : null, az: a };
    }
    return { prodStunden: kal[j].prodStunden, quote: kal[j].quoteBezahlteAbwesenheit, quelle: 'kalender', anwesenheitZeitraum: null, az: null };
  }
  // Anlauf auf Werte aus dem Prozesszeitentool nur auf ausdrücklichen Wunsch (P.anlauf.auchPzt): die Abdeckungsplanung gilt als vollständig
  function ohneAnlaufPzt(P, f, modus, ctx) {
    if (ctx.excel || (P.anlauf && P.anlauf.auchPzt === true)) return false;
    return f.herkunft === 'fremd' ? !!f.pzt && hatWert(f.stunden) : modus === 'pzt' || (modus === 'stunden' && stundenAusPzt(f));
  }
  // Übergabe ohne Tarif (pzt-uebergabe Formatversion 2, Abschnitt P): Das Prozesszeitentool liefert Personenstunden und Netto-FTE, aber keine
  // Brutto-FTE. Die Funktion rechnet über Einsatzstunden mit dem Kalender der Kalkulation; die Abdeckungsplanung gilt wie bei „pzt“ als vollständig.
  // Saisonprofil ebenso (Nr. 62): Das Prozesszeitentool plant die Monate schon, ein Profil hier rechnete eine zweite Spitze.
  // Auf Wunsch mit P.spitze.auchPzt, wenn dort ohne Monatsmengen geplant ist
  function ohneSaisonPzt(P, f, modus, ctx) {
    if (ctx.excel || (P.spitze && P.spitze.auchPzt === true)) return false;
    return modus === 'pzt' || (modus === 'stunden' && stundenAusPzt(f));
  }
  function stundenAusPzt(f) { return !!f.pzt && f.quelleFte === 'prozesszeitentool' && hatWert(f.stunden) && !hatWert(f.fteBrutto); }

  // Bezahlte Pause einer Funktion im Jahr j (Nr. 58). Sie wirkt auf Funktionen, deren Bedarf aus den Personenstunden des Prozesszeitentools
  // rechnet und die Pausenstunden tragen (pausenStunden). Die Köpfe folgen weiter den Arbeitsstunden: Ob die Pause bezahlt wird, ändert nicht,
  // wie viele Menschen die Arbeit brauchen. Bezahlt wird je Arbeitsstunde zusätzlich der Anteil quote = Pausenstunden ÷ Arbeitsstunden.
  // Die Lohnkette gilt je bezahlter Stunde. zuschlag, steuerfrei: Faktoren auf die Sätze des Schichtzuschlags, die für die Arbeitsstunden gelten.
  // Ohne Zuschlag in der Pause sinkt der Satz auf den Anteil der Arbeit an der bezahlten Zeit. Steuerfrei nach § 3b EStG ist der Zuschlag nur
  // für tatsächlich geleistete Arbeit, der steuerfreie Satz sinkt deshalb bei jeder bezahlten Pause.
  function bezahltePause(L, f, j, modus, ctx) {
    var ohne = { stunden: 0, quote: 0, zuschlag: 1, steuerfrei: 1 }, art = PAUSE.indexOf(L.pause) > 0 ? L.pause : null;
    if (!art || ctx.excel || modus !== 'stunden' || !stundenAusPzt(f) || !hatWert(f.pausenStunden)) return ohne;
    var hP = Math.max(0, num(wertJahr(ctx, f.pausenStunden, j, 0))), hA = num(wertJahr(ctx, f.stunden, j, 0));
    if (!(hP > 0) || !(hA > 0)) return ohne;
    var arbeit = hA / (hA + hP);
    return { stunden: hP, quote: hP / hA, zuschlag: art === 'bezahlt' ? 1 : arbeit, steuerfrei: arbeit };
  }
  function pruefePause(L, fehler) {
    if (L.pause !== undefined && L.pause !== null && L.pause !== '' && PAUSE.indexOf(L.pause) < 0) fehler.push('Lohn Pause: „' + L.pause + '“ unbekannt (' + PAUSE.join(', ') + ')');
  }

  // Direktes Personal (FTE_PROD): Stundenlohnkette und Jahreskosten je Funktion.
  // Die Brutto-FTE kommen je Funktion aus dem gewählten Bedarf (BEDARF): Übernahme aus der Abdeckungsrechnung des Prozesszeitentools
  // (Entscheidung Nr. 16), Brutto-FTE von Hand, FTE netto mit Bruttofaktor oder Einsatzstunden. Der Excel-Modus rechnet wie die V6.1 netto.
  function personal(P, ach, kal, schicht, ctx) {
    var L = P.lohn || {}, j0 = ach.jahre[0], prodMax = Math.max.apply(null, ach.jahre.map(function (j) { return kal[j].prodStunden; }));
    return (P.personal || []).map(function (f) {
      if (f.herkunft === 'fremd') return fremdpersonal(f, ach, kal, ctx, P);
      var sm = schicht[f.schichtmodell], zeilen = {}, grund = null, kosten = {}, ressource = {}, stundensatz = {}, tarif = null, zul = null;
      var modus = bedarfVon(f, ctx), T = (L.tarif || {})[f.lg], ohneAnl = ohneAnlaufPzt(P, f, modus, ctx), ohneSai = ohneSaisonPzt(P, f, modus, ctx);
      if (modus === 'pzt' && !ctx.excel && !(f.arbeitszeit && ach.jahre.some(function (j) { return f.arbeitszeit[j]; }))) ctx.ohneArbeitszeit.push(f.name || f.id);
      ach.jahre.forEach(function (j, i) {
        // Tarif des Startjahres, danach mit der Steigerung der Lohngruppe. Steht für ein späteres Jahr ein Tarif in der Tabelle
        // (abgeschlossener Tarifvertrag), gilt er (nicht im Excel-Modus: die V6.1 kennt nur den Tarif des Startjahres).
        // Die Zulage steigt mit der Steigerung.
        var st = 1 + num(jahresWert((L.steigerung || {})[f.lg], j, num(L.steigerungStandard)));
        if (i === 0) { tarif = num(jahresWert(T, j0, 0)); zul = num(f.zulage); }
        else {
          tarif = !ctx.excel && T !== null && typeof T === 'object' && typeof T[j] === 'number' ? T[j] : tarif * st;
          zul *= st;
        }
        grund = tarif + zul;
        // Schichtzuschlag: gewichteter Satz je Jahr aus dem Prozesszeitentool (schichtzuschlag), sonst aus dem Schichtmodell (R3)
        var szPzt = !ctx.excel && f.schichtzuschlag !== undefined && f.schichtzuschlag !== null, pz = bezahltePause(L, f, j, modus, ctx);
        var szRoh = szPzt ? num(wertJahr(ctx, f.schichtzuschlag, j, 0, f.name + ' Schichtzuschlag')) : (sm ? sm.zuschlag : 0), szSatz = szRoh * pz.zuschlag;
        // Steuerfreier Anteil (§ 3b EStG, Nr. 23): aus dem Prozesszeitentool je Jahr, sonst aus dem Schichtmodell. Kommt nur der Zuschlag
        // aus dem Prozesszeitentool, gilt das Verhältnis des Schichtmodells; ohne beides keine Beitragsfreiheit (wie V6.1)
        var sfSatz = 0;
        if (!ctx.excel) {
          if (f.schichtzuschlagSteuerfrei !== undefined && f.schichtzuschlagSteuerfrei !== null) sfSatz = num(wertJahr(ctx, f.schichtzuschlagSteuerfrei, j, 0, f.name + ' steuerfreier Schichtzuschlag'));
          else if (szPzt) { sfSatz = sm && sm.zuschlag > 0 ? szRoh * sm.steuerfrei / sm.zuschlag : 0; if (!sm && szSatz > 0 && ctx.ohneSteuerfrei.indexOf(f.name) < 0) ctx.ohneSteuerfrei.push(f.name); }
          else sfSatz = sm ? sm.steuerfrei : 0;
          sfSatz = Math.max(0, Math.min(sfSatz * pz.steuerfrei, szSatz));
        }
        // Bezahlte Abwesenheit (Urlaub, Feiertage, Krankheit, Freistellung) nach dem Lohnausfallprinzip mit regelmäßigen Schichtzuschlägen
        // und Prämien (§ 11 BUrlG, §§ 2, 4 EFZG; Nr. 23); lohn.abwesenheitBasis 'grundlohn' wie V6.1, z. B. wenn der Tarifvertrag es so regelt.
        // Sozialversicherung: steuerfreie Zuschläge für geleistete Arbeit sind beitragsfrei bis zu einem Grundlohn von 25 €/h, außer in der
        // Unfallversicherung (§ 1 SvEV); in der Abwesenheit fortgezahlte Zuschläge sind beitragspflichtig
        var K = kalenderZeile(f, j, kal, modus, ctx);
        var voll = !ctx.excel && L.abwesenheitBasis !== 'grundlohn', praem = grund * num(L.praemien), sz = grund * szSatz;
        var soz = (voll ? grund + sz + praem : grund) * K.quote;
        var svFrei = ctx.excel ? 0 : sfSatz * Math.min(grund, SV_GRENZE_STUNDE), svFreiSatz = Math.max(0, num(L.svAG) - num(L.uvAG));
        var prod = grund + soz + praem + sz, ag = prod * (1 + num(L.svAG)) - svFrei * svFreiSatz + grund * num(L.lohnnebengemeinkosten);
        var netto = null, brutto, bf = null, lp = leistungJePlatz(P, sm, ctx), bfErw = lp !== null ? bruttofaktor({ leistungsstunden: lp }, ctx.excel ? prodMax : K.prodStunden) : null;
        if (modus === 'pzt' || modus === 'brutto') {
          brutto = num(wertJahr(ctx, f.fteBrutto, j, 0, f.name + ' Brutto-FTE'));
          netto = hatWert(f.fteNetto) ? num(wertJahr(ctx, f.fteNetto, j, 0)) : null;
          bf = netto ? brutto / netto - 1 : null;
          // Gegenprobe: Bruttofaktor aus Brutto und Netto gegen Schichtmodell und Kalender
          if (modus === 'brutto' && netto && bfErw !== null && (bf < 0 || Math.abs(bf - bfErw) > GEGENPROBE_TOLERANZ)) {
            var gp = ctx.gegenprobe[f.id];
            if (!gp || Math.abs(bf - bfErw) > Math.abs(gp.bf - gp.erwartet)) ctx.gegenprobe[f.id] = { name: f.name || f.id, jahr: j, brutto: brutto, netto: netto, bf: bf, erwartet: bfErw };
          }
        } else if (modus === 'stunden') {
          var hEin = num(wertJahr(ctx, f.stunden, j, 0, f.name + ' Einsatzstunden')), nenner = K.prodStunden * ach.monate[j] / 12;
          brutto = nenner > 0 ? hEin / nenner : 0;
          // Netto-FTE des Prozesszeitentools als Auskunft: Brutto ÷ Netto − 1 ist der Aufschlag, den der Kalender der Kalkulation ergibt
          if (!ctx.excel && stundenAusPzt(f) && hatWert(f.fteNetto)) { netto = num(wertJahr(ctx, f.fteNetto, j, 0)); bf = netto ? brutto / netto - 1 : null; }
        } else {
          bf = bfErw !== null ? bfErw : 0;
          netto = ctx.excel ? num(jahresWert(f.fteNetto, j, i ? zeilen[ach.jahre[i - 1]].fteNetto : 0)) : num(wertJahr(ctx, f.fteNetto, j, 0, f.name + ' FTE'));
          brutto = netto * (1 + bf);
        }
        var af = ctx.anlauf && !ohneAnl ? ctx.anlauf.faktor[j] : 1, mb = saisonBedarf(ctx, f.id, j, ohneAnl, ohneSai), sf = mb ? mb.besetzung : 1;
        if (af * sf !== 1) { brutto *= af * sf; if (netto !== null) netto *= af * sf; }
        var mn = massnahmeFaktor(P, ctx, f.id, j, brutto);
        if (mn) { brutto *= mn.faktor; if (netto !== null) netto *= mn.faktor; }
        // Bezahlte Pause (Nr. 58): je Arbeitsstunde kommt der Anteil der Pause zur bezahlten Zeit, die Köpfe bleiben
        var k = ag * K.prodStunden * brutto * ach.monate[j] / 12 * (1 + pz.quote);
        zeilen[j] = { anlaufFaktor: af, saisonFaktor: sf, monat: mb, grundlohn: grund, sozialloehne: soz, praemien: praem, schichtzuschlag: sz, steuerfrei: sfSatz, svFrei: svFrei, svErsparnis: svFrei * svFreiSatz,
          produktivlohn: prod, agLohnStunde: ag, bruttofaktor: bf, bruttofaktorErwartet: bfErw, fteNetto: netto, fteBrutto: brutto, kosten: k,
          massnahme: mn, prodStunden: K.prodStunden, quoteAbwesenheit: K.quote, kalender: K.quelle, anwesenheitZeitraum: K.anwesenheitZeitraum, arbeitszeit: K.az, pausenQuote: pz.quote };
        kosten[j] = k; ressource[j] = brutto; stundensatz[j] = ag * (1 + pz.quote);
      });
      return { id: f.id, name: f.name, typ: 'personal', block: 'personal', saetze: f.saetze || null, herkunft: 'eigen', bedarf: modus, ohneAnlauf: ohneAnl, ohneSaison: ohneSai,
        quelleFte: modus === 'pzt' ? 'prozesszeitentool' : modus === 'netto' ? 'bruttofaktor' : modus, jahre: zeilen, kosten: kosten, ressource: ressource, stundensatz: stundensatz, mindestAnteil: mindestJeJahr(f, ach.jahre) };
    });
  }

  // Fremdpersonal (Nr. 12, Abschnitt 5.8): Stundensatz des Dienstleisters × Einsatzstunden statt der Lohnkette. Der Dienstleister trägt
  // Urlaub und Krankheit; bezahlt werden die Stunden im Einsatz. Einsatzstunden = Abdeckungsstunden aus dem Prozesszeitentool
  // (stunden je Projektjahr); ohne sie geschätzt als FTE × produktive Stunden × Monate / 12. Der Stundensatz steigt mit steigerung
  // oder wird je Jahr angegeben; zuschlag deckt z. B. Schichtzuschläge, die der Dienstleister gesondert berechnet.
  function fremdpersonal(f, ach, kal, ctx, P) {
    var ohneAnl = ohneAnlaufPzt(P || {}, f, null, ctx), kosten = {}, ressource = {}, stundensatz = {}, zeilen = {}, satz = 0, geschaetzt = false, z = num(f.zuschlag), mindest = null;
    ach.jahre.forEach(function (j, i) {
      satz = fremdSatz(f, i, j, satz, ctx);
      var h, hatStunden = f.stunden !== undefined && f.stunden !== null;
      if (hatStunden) h = num(wertJahr(ctx, f.stunden, j, 0, f.name + ' Einsatzstunden'));
      else { h = fremdStundenAusFte(f, j, kal, ach, ctx); geschaetzt = true; }
      var af = ctx.anlauf && !ohneAnl ? ctx.anlauf.faktor[j] : 1; h *= af;
      var mn = massnahmeFaktor(P || {}, ctx, f.id, j, h); if (mn) h *= mn.faktor;
      var ab = fremdAbrechnung(f, j, h, satz, z, ach, ctx), k = ab.kosten;
      zeilen[j] = { anlaufFaktor: af, stundensatz: satz, zuschlag: z, stunden: h, kosten: k, abrechnung: ab.abrechnung, massnahme: mn };
      if (ab.mindest > 0) (mindest = mindest || {})[j] = ab.mindest;
      kosten[j] = k; ressource[j] = h; stundensatz[j] = satz * (1 + z);
    });
    if (geschaetzt) ctx.fremdGeschaetzt.push(f.name);
    return { id: f.id, name: f.name, typ: 'fremdpersonal', block: 'fremdpersonal', saetze: f.saetze || null, herkunft: 'fremd', dienstleister: f.dienstleister || '',
      quelleStunden: geschaetzt ? 'fte' : (f.pzt ? 'prozesszeitentool' : 'hand'), ohneAnlauf: ohneAnl, jahre: zeilen, kosten: kosten, ressource: ressource, stundensatz: stundensatz, mindestKosten: mindest, mindestAnteil: mindestJeJahr(f, ach.jahre) };
  }
  // Satz des Dienstleisters: genannter Jahreswert, sonst Vorjahr mit Steigerung
  function fremdSatz(f, i, j, vorjahr, ctx) {
    var jeJahr = f.stundensatz !== null && typeof f.stundensatz === 'object', genannt = i === 0 || (jeJahr && f.stundensatz[j] !== undefined);
    if (!genannt && f.steigerung !== undefined && f.steigerung !== null) return vorjahr * (1 + num(jahresWert(f.steigerung, j, 0)));
    return num(wertJahr(ctx, f.stundensatz, j, 0, f.name + ' Stundensatz'));
  }
  function fremdStundenAusFte(f, j, kal, ach, ctx) {
    var fte = f.fteBrutto !== undefined && f.fteBrutto !== null ? f.fteBrutto : f.fteNetto;
    return num(wertJahr(ctx, fte, j, 0, f.name + ' FTE')) * kal[j].prodStunden * ach.monate[j] / 12;
  }
  // Vereinbarung mit dem Dienstleister (Nr. 81): abgerechnet werden die vertraglichen, nicht die geplanten Stunden
  function fremdAbrechnung(f, j, h, satz, z, ach, ctx) {
    var ab = ctx.excel ? null : KZ.abrechnung(h, f.abrechnung, f.zeitarten && f.zeitarten[j], ach.monate[j]);
    if (!ab) return { abrechnung: null, kosten: satz * (1 + z) * h, mindest: 0 };
    return { abrechnung: ab, kosten: satz * ((1 + z) * ab.stunden + ab.zuschlagSatz * ab.einsatz), mindest: ab.mindest > 0 ? satz * (1 + z) * ab.mindest : 0 };
  }
  // Maßnahmen (Nr. 83): angesetzte Minderung des Bedarfs, nie unter die Mindestbesetzung der Verteilung
  function massnahmenKontext(P, ach, ctx) { return ctx.excel || !(P.massnahmen || []).length ? null : KZ.minderung(P, ach, monatsGewichte(P, ach)); }
  function massnahmenZeile(P, ach, ctx) { return ctx.massnahmen ? KZ.massnahmenKosten(P, ach) : []; }
  // Indizes (Nr. 84) als Steigerungen in den Eingaben; der Excel-Modus kennt sie nicht
  function eingabenWirksam(P, ach, ctx) { return ctx.excel ? P : KZ.wirksam(P, ach.jahre); }
  function massnahmeFaktor(P, ctx, id, j, bedarf) {
    var m = ctx.massnahmen && ctx.massnahmen[id] && ctx.massnahmen[id][j]; if (!m || !(bedarf > 0) || !(m.rechnerisch > 0)) return null;
    var mind = num(((P.verteilung || {})[id] || {}).mindest), neu = Math.max(Math.min(mind, bedarf), bedarf - m.angesetzt);
    return { vorher: bedarf, rechnerisch: m.rechnerisch, angesetzt: bedarf - neu, faktor: neu / bedarf };
  }

  // Anlaufkurve (ENTSCHEIDUNGEN Nr. 33): Der Leistungsgrad des direkten Personals steigt ab SOP linear von P.anlauf.leistungsgrad auf 100 %
  // in P.anlauf.monate Monaten. Geringerer Leistungsgrad heißt mehr FTE bzw. Einsatzstunden für dieselbe Menge (1 / Leistungsgrad).
  // Jahresnäherung: Faktor je Projektjahr = 1 + Mehrbedarf in Monaten voller Besetzung ÷ Monate des Jahres, mit
  // Mehrbedarf = ∫ (1 / L(t) − 1) dt = monate / (1 − g) · ln(L(t) / g) − t. Ohne P.anlauf (ältere Akten) und im Excel-Modus kein Anlauf;
  // neue Kalkulationen setzen die Vorgabe ANLAUF_VORGABE.
  var ANLAUF_VORGABE = { leistungsgrad: 0.8, monate: 3 };
  function anlaufKurve(P, ach, ctx) {
    var A = P.anlauf, out = { leistungsgrad: 1, monate: 0, aktiv: false, faktor: {}, mehrMonate: 0 };
    ach.jahre.forEach(function (j) { out.faktor[j] = 1; });
    if (ctx.excel || !A) return out;
    var g = num(A.leistungsgrad, 1), d = num(A.monate, 0);
    out.leistungsgrad = g; out.monate = d;
    if (!(g > 0 && g < 1 && d > 0)) return out;
    out.aktiv = true;
    var F = function (t) { t = Math.min(Math.max(t, 0), d); return d / (1 - g) * Math.log((g + (1 - g) * t / d) / g) - t; }, t0 = 0;
    out.F = F;
    ach.jahre.forEach(function (j) { var m = ach.monate[j], e = F(t0 + m) - F(t0); out.faktor[j] = m > 0 ? 1 + e / m : 1; out.mehrMonate += e; t0 += m; });
    return out;
  }

  // Saisonprofile und Spitzen (ENTSCHEIDUNGEN Nr. 32). Je Preisbaustein 12 Monatsfaktoren (Januar bis Dezember, relativ; der Kern
  // normiert sie je Projektjahr auf den Mittelwert der Monate im Vertrag, gewichtet mit den Tagen). Das Profil einer Funktion des
  // eigenen Personals ist das Mittel der Profile ihrer Preisbausteine, gewichtet mit den Anteilen der Verteilung (ohne Profil: flach).
  // Mit Anlauf zählt dessen Mehrbedarf je Monat dazu (1 / Leistungsgrad, Nr. 33). Die Besetzung bleibt der Jahreswert (Mittel der Monate);
  // der Bedarf über der Besetzung ist die Spitze, abgedeckt nach der Regel der Lohngruppe. Unter der Besetzung bleibt das eigene Personal
  // bezahlt (es ist in der Jahresrechnung enthalten). Fremdpersonal folgt mit seinen Stunden der Menge und hat keine Spitze.
  // Ohne Saisonprofil und im Excel-Modus bleibt alles wie bisher (Jahre, Anlauf als Jahresnäherung).
  function hatSaison(p) { return !!p && Array.isArray(p.saison) && p.saison.length === 12; }
  function monatsGewichte(P, ach) {
    var a = datum(P.zeitraum.sop), e = datum(P.zeitraum.eop), G = {};
    ach.jahre.forEach(function (j) {
      G[j] = [];
      for (var m = 0; m < 12; m++) {
        var von = new Date(Date.UTC(j, m, 1)), bis = new Date(Date.UTC(j, m + 1, 0)), tage = bis.getUTCDate();
        var v = a > von ? a : von, b = e < bis ? e : bis;
        G[j].push(b >= v ? (tageZwischen(v, b) + 1) / tage : 0);
      }
    });
    return G;
  }
  function saisonKontext(P, ach, ctx) {
    var out = { aktiv: false };
    if (ctx.excel || !(P.preise || []).some(hatSaison)) return out;
    var G = monatsGewichte(P, ach), prof = {}, plan = {}, A = {};
    (P.preise || []).forEach(function (p) {
      plan[p.id] = abrechnungsmengen(p, ctx, ach);
      if (!hatSaison(p)) return;
      prof[p.id] = {};
      ach.jahre.forEach(function (j) {
        var w = G[j], sw = 0, sp = 0;
        for (var m = 0; m < 12; m++) { sw += w[m]; sp += w[m] * num(p.saison[m]); }
        prof[p.id][j] = sp > 0 ? p.saison.map(function (x) { return num(x) * sw / sp; }) : null;
      });
    });
    // Anlauf je Monat: Mittel von 1 / L(t) über den Monat, t in Monaten ab SOP
    var t = 0, An = ctx.anlauf;
    ach.jahre.forEach(function (j) {
      A[j] = [];
      for (var m = 0; m < 12; m++) { var w = G[j][m]; A[j].push(An && An.aktiv && w > 0 ? 1 + (An.F(t + w) - An.F(t)) / w : 1); t += w; }
    });
    out = { aktiv: true, gewichte: G, profile: prof, anlaufMonat: A, plan: plan, vt: P.verteilung || {} };
    return out;
  }
  // Profil einer Kostenposition im Jahr j (Mittel 1 über die Monate im Vertrag) oder null (flach)
  function profilVon(S, id, j) {
    var v = S.vt[id];
    if (!v || geschluesselt(v)) return null;
    var a = anteileJahr(v, S.plan, j), s = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], sa = 0, mit = false;
    Object.keys(a).forEach(function (pb) {
      var q = num(a[pb]); if (!(q > 0)) return;
      var pr = S.profile[pb] && S.profile[pb][j]; sa += q; if (pr) mit = true;
      for (var m = 0; m < 12; m++) s[m] += q * (pr ? pr[m] : 1);
    });
    return mit && sa > 0 ? s.map(function (x) { return x / sa; }) : null;
  }
  // Bedarf je Monat relativ zur Besetzung (Mittel 1) und Faktor der Besetzung gegenüber der Jahresnäherung des Anlaufs
  function monatsBedarf(S, id, j, ohneAnlauf) {
    var w = S.gewichte[j], A = ohneAnlauf ? S.gewichte[j].map(function () { return 1; }) : S.anlaufMonat[j], pr = profilVon(S, id, j), sw = 0, sa = 0, sb = 0, b = [];
    for (var m = 0; m < 12; m++) { var x = (pr ? pr[m] : 1) * A[m]; b.push(x); sw += w[m]; sa += w[m] * A[m]; sb += w[m] * x; }
    if (!(sb > 0)) return null;
    return { profil: pr, relativ: b.map(function (x, m) { return w[m] > 0 ? x * sw / sb : 0; }), besetzung: sa > 0 ? sb / sa : 1 };
  }
  // Funktionen aus dem Prozesszeitentool, deren Preisbausteine ein Saisonprofil tragen: ohne oder mit zweiter Spitze (Nr. 62)
  function saisonHinweise(P, ctx, pers) {
    var S = ctx.saison, ueb = pers.filter(function (x) {
      var f = (P.personal || []).filter(function (y) { return y.id === x.id; })[0];
      return f && x.herkunft !== 'fremd' && (x.bedarf === 'pzt' || (x.bedarf === 'stunden' && stundenAusPzt(f))) && ctx.jahre.some(function (j) { return profilVon(S, x.id, j); });
    });
    function namen(ohne) { return ueb.filter(function (x) { return !!x.ohneSaison === ohne; }).map(function (x) { return x.name; }).join(', '); }
    var mit = namen(false), ohne = namen(true), out = [];
    if (mit) out.push('Saisonprofil wirkt auch auf FTE und Stunden aus dem Prozesszeitentool: ' + mit + '. Sind die Monatsmengen dort schon geplant, zählt die Spitze doppelt');
    if (ohne) out.push('Saisonprofil wirkt nicht auf Funktionen aus dem Prozesszeitentool: ' + ohne + '. Die Planung gilt dort als vollständig; einschalten unter Spitzen („auch auf die Übernahme“)');
    return out;
  }
  function saisonBedarf(ctx, id, j, ohneAnlauf, ohneSaison) { return ctx.saison && ctx.saison.aktiv && !ohneSaison ? monatsBedarf(ctx.saison, id, j, ohneAnlauf) : null; }
  function spitzenRegel(P, lg) {
    var Sp = P.spitze || {}, r = ((Sp.lohngruppen || {})[lg]) || {};
    var art = r.art || Sp.art || SPITZE_VORGABE.art;
    var satz = r.stundensatz !== undefined && r.stundensatz !== null ? r.stundensatz : Sp.stundensatz;
    var z = r.zuschlag !== undefined && r.zuschlag !== null ? r.zuschlag : (Sp.zuschlag !== undefined && Sp.zuschlag !== null ? Sp.zuschlag : SPITZE_VORGABE.zuschlag);
    return { art: art, stundensatz: typeof satz === 'number' ? satz : null, zuschlag: num(z), eigen: !!(Sp.lohngruppen || {})[lg] };
  }
  // Kosten der Spitze je Jahr: Stunden über der Besetzung × Satz der Regel. Fremdpersonal: Stundensatz der Regel, steigt wie der
  // Tarif der Lohngruppe; Überstunden: AG-Lohn je Stunde + Zuschlag auf den Grundlohn (mit SV-AG); befristete Einstellung: AG-Lohn je
  // Stunde (Monate wie das eigene Personal, ohne Zuschlag)
  function spitzeKosten(P, rg, z, z0, stunden) {
    var L = P.lohn || {};
    if (rg.art === 'ueberstunden') return stunden * (z.agLohnStunde + z.grundlohn * rg.zuschlag * (1 + num(L.svAG))) * (1 + num(z.pausenQuote));
    if (rg.art === 'befristet') return stunden * z.agLohnStunde * (1 + num(z.pausenQuote));
    if (rg.stundensatz === null) return stunden * z.agLohnStunde;   // Platzhalter, die Prüfung meldet den fehlenden Satz
    return stunden * rg.stundensatz * (z0.grundlohn > 0 ? z.grundlohn / z0.grundlohn : 1);
  }
  function spitzen(P, ach, kal, pers, ctx) {
    var S = ctx.saison, out = { aktiv: !!S.aktiv, je: [], jahre: {}, kostenSumme: 0, ohneSatz: [], ueberGrenze: [] };
    ach.jahre.forEach(function (j) { out.jahre[j] = 0; });
    if (!S.aktiv) return out;
    (P.personal || []).forEach(function (f, i) {
      var x = pers[i]; if (!x || x.herkunft === 'fremd') return;
      var rg = spitzenRegel(P, f.lg), e = { id: x.id, name: x.name, lg: f.lg, art: rg.art, regel: rg, jahre: {}, kosten: 0, spitzeFte: 0, quote: 0 }, mit = false;
      ach.jahre.forEach(function (j, k) {
        var z = x.jahre[j], mb = z && z.monat;
        if (!mb) { e.jahre[j] = { fteMonate: 0, spitzeFte: 0, stunden: 0, kosten: 0, quote: 0 }; return; }
        var fm = 0, mx = 0, w = S.gewichte[j];
        for (var m = 0; m < 12; m++) { var u = Math.max(0, mb.relativ[m] - 1); fm += w[m] * u; if (w[m] > 0) mx = Math.max(mx, u); }
        fm *= z.fteBrutto; var h = fm * (z.prodStunden || kal[j].prodStunden) / 12, kk = h > 0 ? spitzeKosten(P, rg, z, x.jahre[ach.jahre[0]], h) : 0;
        e.jahre[j] = { fteMonate: fm, spitzeFte: mx * z.fteBrutto, stunden: h, kosten: kk, quote: mx, profil: mb.profil, relativ: mb.relativ };
        z.spitze = e.jahre[j]; z.kosten += kk; x.kosten[j] += kk;
        e.kosten += kk; e.spitzeFte = Math.max(e.spitzeFte, mx * z.fteBrutto); e.quote = Math.max(e.quote, mx); out.jahre[j] += kk;
        if (h > 0) mit = true;
      });
      out.kostenSumme += e.kosten; out.je.push(e);
      if (mit && rg.art === 'fremd' && rg.stundensatz === null) out.ohneSatz.push(x.name);
      if (mit && rg.art === 'ueberstunden' && e.quote > num(SPITZE_VORGABE.grenzeUeberstunden)) out.ueberGrenze.push(x.name + ' (' + pct(e.quote) + ')');
    });
    return out;
  }

  // Indirektes Personal (FTE_OH): Jahresgehalt × (1 + Zuschlag) × (1 + SV-AG), jährliche Steigerung
  function overhead(P, ach, ctx) {
    var L = P.lohn || {};
    return (P.overhead || []).map(function (f) {
      var kosten = {}, ressource = {}, zeilen = {}, geh = null;
      ach.jahre.forEach(function (j, i) {
        geh = i === 0 ? num(f.jahresgehalt) : geh * (1 + num(jahresWert(L.steigerungOverhead, j, 0)));
        var fte = num(wertJahr(ctx, f.fte, j, 0, f.name + ' FTE'));
        zeilen[j] = overheadZeile(P, f, geh, j, ctx);
        kosten[j] = zeilen[j].jeFte * fte * ach.monate[j] / 12; ressource[j] = fte;
      });
      return { id: f.id, name: f.name, typ: 'overhead', block: 'personal', saetze: f.saetze || null, jahre: zeilen, kosten: kosten, ressource: ressource };
    });
  }
  // Jahreskosten einer Stelle (Nr. 82): Gehalt mit Beiträgen (Regelwerk mit Bemessungsgrenzen, sonst Pauschale), Zulagen ohne Beitrag und,
  // nur wenn die Funktion vertreten wird, die Abwesenheit
  function overheadZeile(P, f, geh, j, ctx) {
    var L = P.lohn || {}, basis = geh * (1 + num(f.zuschlag));
    if (ctx.excel) return { gehalt: basis, sv: basis * num(L.svAG), zulageFrei: 0, vertretung: 0, jeFte: basis * (1 + num(L.svAG)) };
    var sv = KZ.svGehalt(L, basis, j), frei = num(f.zulageFrei), c = ctx.kal && ctx.kal[j], anw = c ? overheadTage(P, c) : 0, v = f.vertreten && anw > 0 ? (c.tage - c.wochenende) / anw - 1 : 0;
    return { gehalt: basis, sv: sv, zulageFrei: frei, vertretung: v, jeFte: (basis + sv + frei) * (1 + v) };
  }
  // Anwesenheitstage des indirekten Personals (FTE_OH Zeilen 8–16): eigene Abwesenheiten, ohne Angabe wie beim direkten Personal
  function overheadTage(P, c) {
    var k = P.kalender || {}, ko = k.overhead || {};
    return c.tage - c.wochenende - c.feiertage - num(ko.urlaub, num(k.urlaub, 30)) - num(ko.freistellung, num(k.freistellung, 0)) - num(ko.krankheit, num(k.krankheit, KRANK_VORGABE));
  }

  function pmt(r, n, pv) { return r ? pv * r / (1 - Math.pow(1 + r, -n)) : pv / n; }

  // Investitionen (CAPEX). Excel-Modus wie V6.1: Umlage über die Jahre im Vertrag, Wartung als Anteil der AfA, ROCE mit dem
  // Zinsschalter, Zinsen als Annuität und nicht in den Preisen (B1).
  function capexExcel(c, P, ach, out) {
    var K = P.kapital || {}, wert = out.wert, monAbschr = 0, bis = c.bisJahr !== undefined ? c.bisJahr : ach.jahre[ach.jahre.length - 1], rw = num(c.restwert), r = num(K.zins) / 12;
    function drin(j) { return j >= c.vonJahr && j <= bis; }
    ach.jahre.forEach(function (j) { if (drin(j)) monAbschr += ach.monate[j]; });
    out.monate = monAbschr;
    ach.jahre.forEach(function (j) {
      var m = drin(j) ? ach.monate[j] : 0, afa = monAbschr ? wert / monAbschr * m : 0, rwAnteil = monAbschr ? rw / monAbschr * m : 0;
      var zins = c.zinsen && afa ? pmt(r, monAbschr, wert) * m - afa : 0, roce = c.zinsen ? afa * num(K.roce) : 0, wart = afa * num(K.wartung);
      out.jahre[j] = { afa: afa, roce: roce, wartung: wart, zinsen: zins, restwert: rwAnteil };
      out.kosten[j] = afa + roce + wart - rwAnteil;      // preisrelevant (CAPEX!CE)
      out.kostenMgmt[j] = afa + roce + wart;             // MGMT Zeile 52, ohne Abzug des Restwerts
    });
  }
  // Drei Fälle am Ende des Einsatzes (Nr. 60). weiter: Das Gerät wird anderswo weiter genutzt, der Vertrag trägt nur den Wertverzehr
  // seiner Monate (Anschaffungswert ÷ Nutzungsdauer). verkauf: Der Nettoerlös (restwert) kommt am Ende zurück. keine: Der Vertrag
  // trägt den ganzen Wert. Ohne Angabe (ältere Dateien): mit Restwert „verkauf“, mit Nutzungsdauer „weiter“, sonst „keine“.
  var VERWERTUNG = ['weiter', 'verkauf', 'keine'];
  function verwertungVon(c) {
    var nd = num(c.nutzungsdauer) > 0, f = c.verwertung || (num(c.restwert) > 0 ? 'verkauf' : (nd ? 'weiter' : 'keine'));
    return f === 'weiter' && !nd ? 'keine' : f;   // ohne Nutzungsdauer lässt sich der Wertverzehr nicht teilen; die Prüfung meldet es
  }
  // Monate der Abschreibung, Ende des Einsatzes und Restwert. Ohne Nutzungsdauer gelten die Jahre vonJahr bis bisJahr im Vertrag.
  // vertrag: Monate je Jahr des Vertrags; im Optionszeitraum bleibt die Abschreibung damit bei den Monaten des Vertrags.
  function capexPlan(c, ach, vertrag) {
    var jl = ach.jahre[ach.jahre.length - 1], einsatz = c.einsatzBisJahr !== undefined ? c.einsatzBisJahr : jl, nd = num(c.nutzungsdauer), fall = verwertungVon(c);
    var ende = nd > 0 || c.bisJahr === undefined ? einsatz : Math.max(einsatz, c.bisJahr);
    function monate(bis) { return sum(ach.jahre.map(function (j) { return j >= c.vonJahr && j <= bis ? num(vertrag[j]) : 0; })); }
    var n = fall === 'weiter' ? nd : (nd > 0 ? Math.min(nd, monate(einsatz)) : monate(c.bisJahr === undefined ? einsatz : c.bisJahr));
    return { fall: fall, monate: n, einsatz: einsatz, ende: ende, restwert: fall === 'verkauf' ? num(c.restwert) : 0 };
  }
  // Gebundenes Kapital × Monate von t0 bis t1: linear vom Anschaffungswert auf den Restwert, danach der Restwert bis zum Ende des
  // Einsatzes. Das ist je vollem Monat der Mittelwert aus Anfangs- und Endbestand, ein angebrochener Monat zählt anteilig.
  function kapitalMonate(wert, plan, t0, t1) {
    var n = plan.monate, a = Math.min(t0, n), b = Math.min(t1, n), rest = Math.max(0, t1 - Math.max(t0, n));
    function kap(t) { return n ? wert - (wert - plan.restwert) * t / n : 0; }
    return (kap(a) + kap(b)) / 2 * (b - a) + rest * plan.restwert;
  }
  // Standard: Abschreibung und Zinsen nach dem Fall, Wartung = Anschaffungswert × Satz je Jahr im Einsatz (Nr. 17), Zinsen in den
  // Selbstkosten (Nr. 2), kein ROCE (E1)
  function capexStandard(c, P, ach, out, vertrag) {
    var K = P.kapital || {}, wert = out.wert, pl = capexPlan(c, ach, vertrag), t = 0;
    out.monate = pl.monate; out.fall = pl.fall;
    ach.jahre.forEach(function (j) {
      var m = j >= c.vonJahr && j <= pl.ende ? ach.monate[j] : 0, anteil = pl.monate ? (Math.min(t + m, pl.monate) - Math.min(t, pl.monate)) / pl.monate : 0;
      var afa = wert * anteil, rwAnteil = pl.restwert * anteil, zins = c.zinsen ? kapitalMonate(wert, pl, t, t + m) * num(K.zins) / 12 : 0;
      var wart = j >= c.vonJahr && j <= pl.einsatz ? wert * num(K.wartung) * ach.monate[j] / 12 : 0;
      t += m;
      out.jahre[j] = { afa: afa, roce: 0, wartung: wart, zinsen: zins, restwert: rwAnteil };
      out.kosten[j] = out.kostenMgmt[j] = afa + wart + zins - rwAnteil;      // eine Definition für Übersicht und Preise
    });
    out.restbuchwert = pl.monate ? wert - (wert - pl.restwert) * Math.min(t, pl.monate) / pl.monate : 0;
    out.einsatzMonate = t;
  }
  function capex(P, ach, ctx) {
    return (P.capex || []).map(function (c) {
      var out = { id: c.id, name: c.name, typ: 'capex', block: 'capex', saetze: c.saetze || null, wert: num(c.preis) * num(c.menge, 1), monate: 0, jahre: {}, kosten: {}, zinsen: {}, restwert: {}, kostenMgmt: {}, ressource: {} };
      if (ctx.excel) capexExcel(c, P, ach, out); else capexStandard(c, P, ach, out, ctx.vertragsMonate || ach.monate);
      ach.jahre.forEach(function (j) { out.zinsen[j] = out.jahre[j].zinsen; out.restwert[j] = out.jahre[j].restwert; out.ressource[j] = num(c.menge, 1); });
      return out;
    });
  }
  // Hinweise zu Nutzungsdauer und Verwertung; ohne beide bleibt es bei der Verteilung über die Vertragsjahre
  function capexHinweise(P, ach, cx) {
    var jl = ach.jahre[ach.jahre.length - 1], out = [];
    (P.capex || []).forEach(function (c, i) {
      var n = 'Investition ' + (c.name || c.id), nd = num(c.nutzungsdauer), mon = cx[i].einsatzMonate;
      if (nd > 0 && nd < mon - 0.05) out.push(n + ': Nutzungsdauer ' + nd + ' Monate endet vor dem Einsatz (' + String(Math.round(mon * 10) / 10).replace('.', ',') + ' Monate); Ersatz als eigene Investition planen');
      if (c.verwertung === 'weiter' && !(nd > 0)) out.push(n + ': Weiterverwendung ohne Nutzungsdauer; der Vertrag trägt den ganzen Anschaffungswert');
      if (c.verwertung && c.verwertung !== 'verkauf' && num(c.restwert) > 0) out.push(n + ': Restwert zählt nur bei Verkauf oder Rücknahme');
      if (c.vonJahr > jl) out.push(n + ': beginnt ' + c.vonJahr + ', der Vertrag endet ' + jl + '; sie kostet hier 0 €. Beginn prüfen');
      if (!(nd > 0) && num(c.bisJahr) > jl && !(num(c.restwert) > 0)) out.push(n + ': Abschreibung bis ' + c.bisJahr + ', der Vertrag endet ' + jl + '; ohne Restwert trägt der Vertrag den ganzen Anschaffungswert. Bei Weiterverwendung die Nutzungsdauer angeben');
    });
    return out;
  }

  // Laufende und einmalige Positionen (OPEX Leasing/Verbräuche, FREMD, MIETE, SOPRO). Bezug (Nr. 61): 'monat' Preis × Menge × Monate
  // (Standard, wie V6.1), 'jahr' Preis × Jahresmenge, angebrochene Jahre anteilig, 'einmalig' Preis × Menge im genannten Jahr.
  // Inflation ab dem zweiten Jahr.
  // Bezug (Nr. 61, 80): leistung = Verbrauch je Einheit eines Preisbausteins, nutzung = je Einsatzstunde einer Funktion, ereignis = Anzahl im
  // Projektjahr, pauschal = ein Betrag über den ganzen Vertrag; kilometer = je gefahrenen Kilometer (Nr. 90)
  var BEZUG = ['monat', 'jahr', 'einmalig', 'leistung', 'nutzung', 'ereignis', 'pauschal', 'kilometer'], BEZUG_VERBRAUCH = ['leistung', 'nutzung', 'kilometer'];
  function bezugVon(p) { return p.bezug || 'monat'; }
  function einmalJahr(p, jahre) { return typeof p.jahr === 'number' ? p.jahr : jahre[0]; }
  // Der Betrag verteilt sich nach Monaten auf die Jahre mit Menge (Nr. 94): Jahre mit Menge 0 bekommen nichts, es entfällt aber auch nichts
  function pauschalFaktor(p, j, ach, ctx) {
    var mit = ach.jahre.filter(function (y) { return num(wertJahr(ctx, p.menge, y, 1)) > 0; }), monate = sum(mit.map(function (y) { return ach.monate[y]; }));
    return monate > 0 && mit.indexOf(j) >= 0 ? ach.monate[j] / monate : 0;
  }
  function bezugFaktor(p, j, ach, ctx) {
    var b = bezugVon(p);
    if (b === 'pauschal') return pauschalFaktor(p, j, ach, ctx);
    if (b === 'ereignis' || BEZUG_VERBRAUCH.indexOf(b) >= 0) return 1;
    return b === 'einmalig' ? (j === einmalJahr(p, ach.jahre) ? 1 : 0) : b === 'jahr' ? ach.monate[j] / 12 : ach.monate[j];
  }
  // Einsatzstunden einer Funktion im Jahr: eigenes Personal aus Brutto-FTE und produktiven Stunden, Fremdpersonal wie geplant
  function einsatzstunden(x, j, ach) { var z = x.jahre[j]; return x.typ === 'fremdpersonal' ? num(x.ressource[j]) : num(z.fteBrutto) * num(z.prodStunden) * ach.monate[j] / 12; }
  // Gerät mit Einsatzstunden aus dem Prozesszeitentool (Nr. 104): Leasingposition oder Investition
  function geraetMitStunden(P, id) { var g = byId(P.positionen || [], id) || byId(P.capex || [], id); return g && hatWert(g.einsatzstunden) ? g : null; }
  function nutzungsstunden(P, id, j, ach, pers) {
    var x = byId(pers || [], id), g = x ? null : geraetMitStunden(P, id);
    return x ? einsatzstunden(x, j, ach) : g ? num(wieVorjahr(g.einsatzstunden, j, ach.jahre, 0)) : 0;
  }
  function bezugsmenge(P, p, j, ach, pers) {
    var b = bezugVon(p);
    if (b === 'leistung') { var q = byId(P.preise || [], p.bezugsgroesse); return q ? abrechnungsmengen(q, { jahre: ach.jahre, vorjahr: {} }, ach)[j] : 0; }
    if (b === 'nutzung') return nutzungsstunden(P, p.bezugsgroesse, j, ach, pers);
    if (b === 'kilometer') return KM.menge(P, p, j, ach.jahre);
    return null;
  }
  // Preisbaustein, dessen Menge der Verbrauch folgt
  function folgtBaustein(P, p) { var b = bezugVon(p); return b === 'leistung' ? p.bezugsgroesse : b === 'kilometer' ? KM.folgt(P, p) : null; }
  function positionen(P, ach, ctx, pers) {
    var infl = (P.kalender || {}).inflation;
    return (P.positionen || []).map(function (p) {
      var kosten = {}, ressource = {}, bezug = {}, preis = null, folgt = folgtBaustein(P, p);
      ach.jahre.forEach(function (j, i) {
        preis = i === 0 ? num(p.preisMonat) : (p.inflation ? preis * (1 + num(p.steigerung !== undefined ? jahresWert(p.steigerung, j, 0) : wertJahr(ctx, infl, j, 0, 'Inflation'))) : preis);
        var f = bezugFaktor(p, j, ach, ctx), menge = f ? num(wertJahr(ctx, p.menge, j, 1, p.name + ' Menge')) : 0;
        var bm = bezugsmenge(P, p, j, ach, pers);
        if (bm !== null) { bezug[j] = { menge: bm, je: menge }; menge *= bm; }
        kosten[j] = preis * menge * f; ressource[j] = menge;
      });
      return { id: p.id, name: p.name, typ: 'position', block: p.block, bezug: bezugVon(p), saetze: p.saetze || null, inflation: !!p.inflation, folgt: folgt, bezugsmenge: bezug, kosten: kosten, ressource: ressource };
    });
  }

  // Implementierung (IMP_*): Miete, Leasing und Verbräuche laufen in der Projektierungsphase schon vor SOP an,
  // dazu Implementierungsteams (Mann-Wochen × Wochenstunden × Stundensatz). Umlage auf Jahr 1 oder anteilig über die Laufzeit.
  // Je Position ein Vorlauf in Monaten vor SOP (vorlaufMonate, Nr. 19), höchstens die Monate ihres Blocks (monateBlock);
  // ohne Angabe die Monate des Blocks, ohne diese die ganze Projektierungsphase.
  // Teammitglied mit funktion (wie IMP_FTE): Selbstkosten je Stunde der Funktion im ersten Projektjahr. Direktes Personal:
  // AG-Lohn je Stunde (FTE_PROD!DE), Wochenstunden aus dem Kalender (Stunden je Tag × 5). Overhead: Jahreskosten je FTE
  // ÷ produktive Stunden (FTE_OH!J51 / G16). Ohne funktion gilt der eingegebene Stundensatz (Anlaufteam).
  // Standard (Block 5b, R9): auch Fremdpersonal und Overhead mit Wochenstunden aus dem Kalender (Overhead: eigener Kalender);
  // der Excel-Modus rechnet dort wie V6.1 mit 40 h.
  function teamSatz(t, P, ach, kal, pers, hinweise, ctx) {
    var j0 = ach.jahre[0], p = (pers || []).filter(function (x) { return x.id === t.funktion; })[0];
    var kk = P.kalender || {}, wsKal = num(kk.stundenTag, 8) * 5, wsOh = ctx && !ctx.excel ? num((kk.overhead || {}).stundenTag, num(kk.stundenTag, 8)) * 5 : 40;
    if (ctx && ctx.excel) wsKal = 40;
    if (p) {
      var z = p.jahre && p.jahre[j0];
      if (z && z.agLohnStunde !== undefined) return { satz: z.agLohnStunde, wochenstunden: num(kk.stundenTag, 8) * 5 };
      if (z && z.stundensatz !== undefined) return { satz: z.stundensatz * (1 + num(z.zuschlag)), wochenstunden: wsKal };   // Fremdpersonal
    }
    var o = (P.overhead || []).filter(function (x) { return x.id === t.funktion; })[0];
    if (o && kal[j0]) {
      var k = P.kalender || {}, ko = k.overhead || {}, std = overheadTage(P, kal[j0]) * num(ko.stundenTag, num(k.stundenTag, 8));
      // Die Abwesenheit steckt schon in den produktiven Stunden: hier ohne Vertretung
      if (std > 0) return { satz: overheadZeile(P, Object.assign({}, o, { vertreten: false }), num(o.jahresgehalt), j0, ctx || {}).jeFte / std, wochenstunden: wsOh };
    }
    hinweise.push('Implementierungsteam ' + (t.name || '') + ': Funktion „' + t.funktion + '“ nicht gefunden, Stundensatz 0');
    return { satz: 0, wochenstunden: 40 };
  }
  function implementierung(P, ach, ctx, kal, pers, hinweise) {
    var I = P.implementierung || {}, mon = num(I.monate), summe = {}, posten = [];
    (P.positionen || []).forEach(function (p) {
      if ((p.block !== 'miete' && p.block !== 'opex') || ['monat', 'jahr'].indexOf(bezugVon(p)) < 0) return;   // nur laufende Kosten laufen vor SOP an
      // Monate je Block (IMP_OPEX!J4, IMP_MIETE!I4; in der Mappe überschreibbar), ohne Angabe die Projektierungsmonate.
      // Vorlauf je Position in beiden Modi: in der Mappe die Laufzeit je Zeile (IMP_OPEX G, IMP_MIETE F, überschreibbar).
      var mb = I.monateBlock && I.monateBlock[p.block] !== undefined && I.monateBlock[p.block] !== null ? Math.max(0, num(I.monateBlock[p.block])) : mon;
      var m = p.vorlaufMonate !== undefined && p.vorlaufMonate !== null ? Math.min(mb, Math.max(0, num(p.vorlaufMonate))) : mb;
      if (m) posten.push({ id: p.id, name: p.name, block: p.block, art: p.art, monate: m, kosten: num(p.preisMonat) * num(jahresWert(p.menge, ach.jahre[0], 1)) * (bezugVon(p) === 'jahr' ? m / 12 : m) });
    });
    (I.team || []).forEach(function (t) {
      var f = t.funktion ? teamSatz(t, P, ach, kal, pers, hinweise, ctx) : { satz: num(t.stundensatz), wochenstunden: 40 };
      var ws = t.wochenstunden !== undefined && t.wochenstunden !== null ? num(t.wochenstunden) : f.wochenstunden;
      posten.push({ name: t.name, team: t.team || (t.funktion ? 'standort' : 'anlauf'), mannwochen: num(t.mannwochen), wochenstunden: ws, stundensatz: f.satz, kosten: num(t.mannwochen) * ws * f.satz });
    });
    var gesamt = sum(posten.map(function (x) { return x.kosten; }));
    // Keine Vorfinanzierungszinsen auf Projektierung und Anlauf (Nr. 20 in der Fassung vom 23.12.2026)
    ach.jahre.forEach(function (j, i) { summe[j] = I.umlage === 'laufzeit' ? gesamt * ach.monate[j] / ach.laufzeitMonate : (i === 0 ? gesamt : 0); });
    var aus = gesamt ? aufteilung({ id: 'implementierung', name: 'Implementierung', typ: 'implementierung', block: 'implementierung', posten: posten, kosten: summe, gesamt: gesamt }, I, ach.jahre) : [];
    return ctx.excel ? aus : aus.concat(abschlusskosten(I.abschluss, ach));
  }
  // Einmalige Kosten am Vertragsende (Rückbau, Räumung; Nr. 71): fallen im letzten Projektjahr an, Verrechnung wie bei der Implementierung
  function abschlusskosten(A, ach) {
    var posten = ((A || {}).posten || []).map(function (x) { return { name: x.name, kosten: num(x.kosten) }; }), gesamt = sum(posten.map(function (x) { return x.kosten; })), k = {};
    if (!gesamt) return [];
    ach.jahre.forEach(function (j, i) { k[j] = i === ach.jahre.length - 1 ? gesamt : 0; });
    return aufteilung({ id: 'abschluss', name: 'Vertragsende', typ: 'implementierung', block: 'implementierung', posten: posten, kosten: k, gesamt: gesamt }, A, ach.jahre);
  }
  // Kombination: Der Anteil einmalAnteil wird eine eigene Kostenposition mit Einmalpreis, der Rest bleibt für die Umlage auf die laufenden Preise.
  // Beide Teile ergeben zusammen 100 % der Kosten.
  function aufteilung(x, V, jahre) {
    if (V.verrechnung !== 'kombination') return [x];
    var a = Math.max(0, Math.min(1, num(V.einmalAnteil))), e = Object.assign({}, x, { id: x.id + '-einmal', name: x.name + ' (Anteil Einmalpreis)', kosten: {}, anteil: a }), u = Object.assign({}, x, { name: x.name + ' (Umlage)', kosten: {}, anteil: 1 - a });
    jahre.forEach(function (j) { e.kosten[j] = x.kosten[j] * a; u.kosten[j] = x.kosten[j] * (1 - a); });
    return [u, e].filter(function (y) { return y.anteil > 0; });
  }
  // Verrechnung einer einmaligen Kostenposition: Angaben der Implementierung bzw. des Vertragsendes
  function einmaligVon(P, id) {
    var I = P.implementierung || {};
    if (/^implementierung(-einmal)?$/.test(id)) return I;
    return /^abschluss(-einmal)?$/.test(id) ? I.abschluss || {} : null;
  }
  // Automatischer Einmalpreis je einmaliger Kostenposition: Implementierung zum Start, Vertragsende im letzten Jahr
  function einmalpreise(P, ach, einmalig, vt, ids) {
    var aus = [];
    (einmalig || []).forEach(function (x) {
      var V = einmaligVon(P, x.id), ganz = (V.verrechnung || 'einmalpreis') === 'einmalpreis' && !vt[x.id];
      if (!ganz && !/-einmal$/.test(x.id)) return;
      var ende = x.id.indexOf('abschluss') === 0, basis = ende ? 'abschluss' : 'implementierung', id = ids[basis] ? 'pb-' + basis : basis;
      var q = { id: id, name: (ende ? 'Vertragsende' : 'Implementierung') + ' (Einmalpreis)', art: 'einmal', auto: true };
      if (ende) { q.mengen = {}; ach.jahre.forEach(function (j, i) { q.mengen[j] = i === ach.jahre.length - 1 ? 1 : 0; }); }
      vt[x.id] = { anteile: {}, fix: 1 }; vt[x.id].anteile[id] = 1; aus.push(q);
    });
    return aus;
  }

  // ───────────── Umlaufvermögen (Nr. 73) ─────────────
  // Kapitalbindung aus Zahlungszielen, Monat für Monat ab SOP: Rechnung am Monatsende, Zahlung nach dem Zahlungsziel des Kunden; Rechnungen der
  // Lieferanten (Fremdpersonal, Betrieb, Miete, Fremdleistungen, Sonderprozesse) ebenso nach dem Lieferantenziel; Löhne ohne Ziel. Beträge ohne
  // Umsatzsteuer. Projektierung und Anlauf werden nicht zusätzlich vorfinanziert (E6). Zinsen = mittlere Bindung des Monats × Zins ÷ 12; Beträge,
  // die nach Vertragsende noch offen sind, zählen zum letzten Jahr.
  var LIEFERANTEN = ['fremdpersonal', 'opex', 'miete', 'fremd', 'sopro'];
  function umlaufAktiv(P) { var U = (P.kapital || {}).umlauf || {}; return num(U.zahlungsziel) > 0 || num(U.lieferantenziel) > 0; }
  function monatsUmsatz(P, R, G) {
    var je = {};
    R.jahre.forEach(function (j) { je[j] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; });
    R.kostentraeger.forEach(function (p) {
      if (!p.imLaufzeitumsatz) return;
      var q = byId(P.preise || [], p.id) || {}, sai = Array.isArray(q.saison) ? q.saison : null;
      R.jahre.forEach(function (j) {
        var u = num(p.preise[j]) * p.mengen[j]; if (!u) return;
        var w = G[j].map(function (g, m) { return g * (sai ? num(sai[m]) : 1); }), akt = G[j].map(function (g, m) { return g > 0 ? m : -1; }).filter(function (m) { return m >= 0; });
        if (p.art === 'einmal') { je[j][/abschluss/.test(p.id) ? akt[akt.length - 1] : akt[0]] += u; return; }
        var s = sum(w); w.forEach(function (x, m) { je[j][m] += s ? u * x / s : 0; });
      });
    });
    return je;
  }
  // Mittlerer offener Betrag im Monat t aus Rechnungen am Ende der Monate k, Zahlungsziel z in Monaten
  function offenIm(L, t, z) {
    var s = 0;
    for (var k = Math.max(0, Math.floor(t - 1 - z)); k < Math.min(t, L.length); k++) s += L[k] * Math.max(0, Math.min(t + 1, k + 1 + z) - Math.max(t, k + 1));
    return s;
  }
  function umlaufRechnung(P, R) {
    var U = P.kapital.umlauf, zins = num(P.kapital.zins), zk = num(U.zahlungsziel) / 30, zl = num(U.lieferantenziel) / 30, G = monatsGewichte(P, R), je = monatsUmsatz(P, R, G);
    var ein = [], aus = [], orte = [], jahr = {}, monate = [], hoechst = 0, summe = 0;
    R.jahre.forEach(function (j) {
      var g = sum(G[j]), k = sum(LIEFERANTEN.map(function (b) { return R.bloecke[b][j].kosten - optionsBlock(R, j, b); }));
      jahr[j] = { forderungen: 0, verbindlichkeiten: 0, gebunden: 0, zinsen: 0 };
      G[j].forEach(function (w, m) { if (w > 0) { orte.push({ jahr: j, monat: m + 1 }); ein.push(je[j][m]); aus.push(g ? k * w / g : 0); } });
    });
    var n = orte.length, je0 = {}; orte.forEach(function (o) { je0[o.jahr] = (je0[o.jahr] || 0) + 1; });
    for (var t = 0; t < n + Math.ceil(Math.max(zk, zl)); t++) {
      var f = offenIm(ein, t, zk), v = offenIm(aus, t, zl), o = orte[Math.min(t, n - 1)], J = jahr[o.jahr], z = (f - v) * zins / 12;
      if (t < n) { J.forderungen += f / je0[o.jahr]; J.verbindlichkeiten += v / je0[o.jahr]; J.gebunden += (f - v) / je0[o.jahr]; }
      J.zinsen += z; summe += z; hoechst = Math.max(hoechst, f);
      monate.push({ jahr: o.jahr, monat: t < n ? o.monat : null, umsatz: t < n ? ein[t] : 0, forderungen: f, verbindlichkeiten: v, gebunden: f - v, zinsen: z });
    }
    return { zahlungsziel: num(U.zahlungsziel), lieferantenziel: num(U.lieferantenziel), zins: zins, imPreis: !!U.imPreis, monate: monate, jahr: jahr, hoechsteForderung: hoechst, zinsen: summe };
  }
  // Zinsen im Preis: eigene Kostenposition ohne Gewinn, Risiko und Verhandlung, verteilt nach den Einzelkosten; kein Aufwand im EBITA (Nr. 25)
  function kapitalbindung(z, jahre) {
    var k = {}; jahre.forEach(function (j) { k[j] = Math.max(0, num((z || {})[j])); });
    return sum(jahre.map(function (j) { return k[j]; })) > 0 ? [{ id: 'umlaufvermoegen', name: 'Zinsen Umlaufvermögen', typ: 'kapitalbindung', block: 'capex', auto: true, saetze: { gewinn: 0, risiko: 0, verhandlung: 0 }, kosten: k, zinsen: k }] : [];
  }

  // OtO-Werte (MGMT Zeilen 104–111, Blatt OtO): Jahreswerte als Mittel über die Laufzeit (gewichtet mit den Monaten),
  // Gross Profit = EBITA + HV + BU mit den Standardsätzen, Investitionen ohne GWG (Stückpreis bis zur GWG-Grenze),
  // Leasing p. a. = Geräte-Leasing (OPEX mit art 'leasing') + Miete. Angebotswährung: Kurs „x je €“ (Stammdaten DB, Wechselkurse).
  // Excel-Modus wie die V6.1: nur der Angebots-TO wird umgerechnet (Befund B14); sonst alle Beträge.
  function otoWerte(P, ach, gv, pos, ctx, hinweise, KT) {
    var jahre = ach.laufzeitMonate / 12, st = (P.saetze || {}).standard || {}, A = P.angebot || {}, kap = P.kapital || {};
    var lz = function (f) { return sum(ach.jahre.map(function (j) { return f(gv[j]); })) / jahre; };
    function werte(u, e) { return { umsatz: u, ebita: e, ebitaMarge: u ? e / u : 0, grossProfit: u * ((u ? e / u : 0) + num(st.hv) + num(st.bu)) }; }
    var grenze = num(kap.gwgGrenze, 1000), invest = 0, gwg = 0;
    (P.capex || []).forEach(function (c) { var w = num(c.preis) * num(c.menge, 1); if (num(c.preis) > grenze) invest += w; else gwg += w; });
    var leasing = sum(pos.filter(function (x) { var q = (P.positionen || []).filter(function (y) { return y.id === x.id; })[0] || {}; return x.block === 'miete' || (x.block === 'opex' && q.art === 'leasing'); })
      .map(function (x) { return sum(ach.jahre.map(function (j) { return x.kosten[j]; })); })) / jahre;
    // EBITA aus den Zuschlägen; im Standard vor kalkulatorischen Zinsen (Nr. 25)
    var r = { angebot: werte(lz(function (g) { return g.umsatzMitV; }), lz(function (g) { return g.gewinn + g.verhandlung + num(g.zinsenKalk); })),
      walkaway: werte(lz(function (g) { return g.umsatzOhneV; }), lz(function (g) { return g.gewinn + num(g.zinsenKalk); })),
      invest: invest, gwg: gwg, gwgGrenze: grenze, leasing: leasing, waehrung: A.waehrung || 'EUR', kurs: num(A.kurs, 1) };
    // Standard (R1): Umsatz und EBITA wie Laufzeitumsatz und Überleitung, damit Preise von Hand, nicht verrechnete Implementierung und
    // Verteilungslücken auch in den OtO-Werten stehen; Gross Profit = EBITA + HV + BU vom angebotenen Umsatz. Excel-Modus wie MGMT der Mappe.
    if (!ctx.excel && KT) {
      var U = KT.ueberleitung, gp = function (u, e, g) { return { umsatz: u / jahre, ebita: e / jahre, ebitaMarge: u ? e / u : 0, grossProfit: g / jahre, gpMarge: u ? g / u : 0 }; };
      r.angebot = gp(KT.laufzeitumsatz.angebot, U.ebita, U.grossProfit);
      r.walkaway = gp(KT.laufzeitumsatz.walkaway, U.ebitaWalkaway, U.grossProfitWalkaway);
    }
    if ((A.waehrung || 'EUR') !== 'EUR' && !(num(A.kurs) > 0)) hinweise.push('Angebotswährung ' + A.waehrung + ' ohne Wechselkurs: Beträge in €');
    var k = r.kurs, um = function (v) { return v * k; };
    r.inWaehrung = ctx.excel
      ? { angebotTO: um(r.angebot.umsatz), grossProfit: r.angebot.grossProfit, ebita: r.angebot.ebita, invest: invest, leasing: leasing,
          walkaway: r.walkaway.umsatz, walkawayGrossProfit: r.walkaway.grossProfit, walkawayEbita: r.walkaway.ebita }
      : { angebotTO: um(r.angebot.umsatz), grossProfit: um(r.angebot.grossProfit), ebita: um(r.angebot.ebita), invest: um(invest), leasing: um(leasing),
          walkaway: um(r.walkaway.umsatz), walkawayGrossProfit: um(r.walkaway.grossProfit), walkawayEbita: um(r.walkaway.ebita) };
    return r;
  }

  function pruefeVerrechnung(V, n, fehler) {
    if (V.verrechnung !== undefined && VERRECHNUNG.indexOf(V.verrechnung) < 0) fehler.push(n + ': Verrechnung „' + V.verrechnung + '“ unbekannt (' + VERRECHNUNG.join(', ') + ')');
    var a = V.einmalAnteil;
    if (V.verrechnung === 'kombination' && !(typeof a === 'number' && a >= 0 && a <= 1)) fehler.push(n + ': Die Kombination braucht den Anteil als Einmalpreis (0–100 %)');
  }
  function pruefeInvestition(c, zahl, fehler) {
    var n = 'Investition ' + (c.name || c.id);
    ['preis', 'menge', 'restwert', 'nutzungsdauer', 'vonJahr', 'bisJahr', 'einsatzBisJahr'].forEach(function (f) { zahl(c[f], n + ' ' + f); });
    if (num(c.restwert) > num(c.preis) * num(c.menge, 1)) fehler.push(n + ': Restwert größer als Anschaffungswert');
    if (c.verwertung !== undefined && VERWERTUNG.indexOf(c.verwertung) < 0) fehler.push(n + ': Verwertung „' + c.verwertung + '“ unbekannt (' + VERWERTUNG.join(', ') + ')');
    if (c.bisJahr !== undefined && num(c.vonJahr) > num(c.bisJahr)) fehler.push(n + ': Abschreibung endet vor dem Beginn');
  }
  function ohneAbschreibung(c) { return typeof c.vonJahr !== 'number' || (typeof c.bisJahr !== 'number' && !(num(c.nutzungsdauer) > 0)); }
  function pruefeBezugsgroesse(p, n, P, fehler) {
    var b = bezugVon(p); if (BEZUG_VERBRAUCH.indexOf(b) < 0) return;
    if (b === 'kilometer') { var m = KM.mangel(P, p); if (m) fehler.push(n + ': ' + m); return; }
    if (b === 'nutzung' && geraetMitStunden(P, p.bezugsgroesse)) return;
    if (!byId((b === 'leistung' ? P.preise : P.personal) || [], p.bezugsgroesse)) fehler.push(n + ': Bezugsgröße fehlt (' + (b === 'leistung' ? 'Preisbaustein' : 'Funktion oder Gerät') + ' wählen)');
  }
  function pruefeBezug(p, n, Z, fehler) {
    if (p.bezug !== undefined && BEZUG.indexOf(p.bezug) < 0) fehler.push(n + ': Bezug „' + p.bezug + '“ unbekannt (' + BEZUG.join(', ') + ')');
    if (bezugVon(p) !== 'einmalig' || typeof p.jahr !== 'number' || !Z.sop || !Z.eop) return;
    if (p.jahr < +String(Z.sop).slice(0, 4) || p.jahr > +String(Z.eop).slice(0, 4)) fehler.push(n + ': Jahr ' + p.jahr + ' der einmaligen Kosten liegt außerhalb der Laufzeit');
  }
  function pruefeStaffel(p, n, fehler) {
    if (p.rundung !== undefined && RUNDUNG.indexOf(p.rundung) < 0) fehler.push(n + ': Rundung „' + p.rundung + '“ unbekannt (' + RUNDUNG.join(', ') + ')');
    if (!p.staffel) return;
    ST.pruefe(p.staffel).forEach(function (t) { fehler.push(n + ' Staffel: ' + t); });
    if (hatWert(p.preisVonHand) || p.bezug) fehler.push(n + ': Staffel und ' + (p.bezug ? 'Bezug' : 'Preis von Hand') + ' zugleich; nur eines von beiden gilt');
  }
  // Eingabeprüfung (Nr. 14): Fehler sperren das Ergebnis, statt still weiterzurechnen
  function pruefe(P) {
    var fehler = [], hinweise = [];
    KZ.pruefe(P, fehler);
    (P.positionen || []).forEach(function (p) { if (p) pruefeBezugsgroesse(p, 'Position ' + (p.name || p.id), P, fehler); });
    function zahl(v, pfad, jahresliste) {
      if (v === undefined || v === null) return;
      if (typeof v === 'number') { if (!isFinite(v)) fehler.push(pfad + ': keine gültige Zahl'); return; }
      if (jahresliste && typeof v === 'object' && !Array.isArray(v)) { Object.keys(v).forEach(function (k) { zahl(v[k], pfad + ' ' + k, false); }); return; }
      fehler.push(pfad + ': „' + v + '“ ist keine Zahl');
    }
    function eindeutig(liste, was) {
      var ids = {};
      (liste || []).forEach(function (x, i) {
        if (!x || x.id === undefined || x.id === null || x.id === '') fehler.push(was + ' ' + (i + 1) + ': Kennung fehlt');
        else if (/^(__proto__|constructor|prototype)$/.test(String(x.id))) fehler.push(was + ' ' + x.id + ': Kennung reserviert');
        else if (Object.prototype.hasOwnProperty.call(ids, x.id)) fehler.push(was + ' ' + x.id + ': Kennung doppelt'); else ids[x.id] = 1;
      });
      return ids;
    }
    if (!P || typeof P !== 'object') return { fehler: ['Keine Projektdaten'], hinweise: hinweise };
    var Z = P.zeitraum || {}, j0 = null;
    if (P.anlauf) {
      var An = P.anlauf; zahl(An.leistungsgrad, 'Anlauf Leistungsgrad'); zahl(An.monate, 'Anlauf Monate');
      if (typeof An.leistungsgrad === 'number' && !(An.leistungsgrad > 0 && An.leistungsgrad <= 1)) fehler.push('Anlauf: Leistungsgrad zu Beginn muss über 0 und höchstens 100 % sein');
      if (typeof An.monate === 'number' && An.monate < 0) fehler.push('Anlauf: Monate dürfen nicht negativ sein');
    }
    (P.preise || []).forEach(function (p) {
      if (p.saison === undefined || p.saison === null) return;
      var n = 'Preisbaustein ' + (p.name || p.id);
      if (!Array.isArray(p.saison) || p.saison.length !== 12 || p.saison.some(function (x) { return typeof x !== 'number' || !isFinite(x) || x < 0; })) fehler.push(n + ': Saisonprofil braucht 12 Monatsfaktoren ab 0');
      else if (!(sum(p.saison) > 0)) fehler.push(n + ': Saisonprofil ist überall 0');
    });
    if (P.spitze) {
      var Sp = P.spitze, regs = [['Spitzen', Sp]];
      Object.keys(Sp.lohngruppen || {}).forEach(function (lg) { regs.push(['Spitzen LG ' + lg, Sp.lohngruppen[lg] || {}]); });
      regs.forEach(function (r) {
        if (r[1].art !== undefined && r[1].art !== null && SPITZE_ARTEN.indexOf(r[1].art) < 0) fehler.push(r[0] + ': Regel „' + r[1].art + '“ unbekannt (' + SPITZE_ARTEN.join(', ') + ')');
        ['stundensatz', 'zuschlag'].forEach(function (k) { if (typeof r[1][k] === 'number' && r[1][k] < 0) fehler.push(r[0] + ': ' + k + ' darf nicht negativ sein'); });
      });
    }
    if (!Z.sop || !Z.eop) fehler.push('Zeitraum: SOP und EOP fehlen');
    else {
      var a = datum(Z.sop), e = datum(Z.eop);
      if (isNaN(a.getTime()) || isNaN(e.getTime())) fehler.push('Zeitraum: Datum nicht lesbar (Format JJJJ-MM-TT)');
      else if (e < a) fehler.push('Zeitraum: Ende (' + Z.eop + ') liegt vor dem Start (' + Z.sop + ')');
      else j0 = a.getUTCFullYear();
      if (Z.optionBis !== undefined && Z.optionBis !== null && Z.optionBis !== '') {
        var ob = datum(Z.optionBis);
        if (isNaN(ob.getTime())) fehler.push('Zeitraum: Option bis nicht lesbar (Format JJJJ-MM-TT)');
        else if (!(ob > e)) fehler.push('Zeitraum: Option bis (' + Z.optionBis + ') muss nach dem Ende (' + Z.eop + ') liegen');
      }
    }
    // Sätze (Nr. 26): Standard, je Kostenblock und je Kostenposition; jeder Satz eine Zahl oder je Jahr, Handling nicht im Standard
    var S = P.saetze || {}, jahreS = {};
    function satzObjekt(o, was) {
      if (!o || typeof o !== 'object') return;
      SATZ_FELDER.concat(['handling']).forEach(function (f) {
        var v = o[f]; zahl(v, was + ' ' + f, true);
        var w = v && typeof v === 'object' ? v : { '': v };
        Object.keys(w).forEach(function (k) { if (k) jahreS[k] = 1; if (typeof w[k] === 'number' && w[k] < 0) fehler.push(was + ' ' + f + (k ? ' ' + k : '') + ': negativ'); });
      });
      if (o.handling !== undefined && o.handling !== null && MARGEN.some(function (f) { return o[f] !== undefined && o[f] !== null; }))
        fehler.push(was + ': Handling ersetzt Gewinn, Risiko und Verhandlung; nur eines von beiden setzen');
    }
    Object.keys(S).forEach(function (b) { satzObjekt(S[b], 'Sätze ' + b); });
    if (S.standard && S.standard.handling !== undefined && S.standard.handling !== null) fehler.push('Sätze standard: Handling gibt es nur je Kostenblock oder Kostenposition');
    var mitSaetzen = [];
    (P.personal || []).forEach(function (f) { if (f && f.saetze) mitSaetzen.push({ x: f, block: f.herkunft === 'fremd' ? 'fremdpersonal' : 'personal', was: 'Personal' }); });
    (P.overhead || []).forEach(function (f) { if (f && f.saetze) mitSaetzen.push({ x: f, block: 'personal', was: 'Indirekte Personalkosten' }); });
    (P.capex || []).forEach(function (c) { if (c && c.saetze) mitSaetzen.push({ x: c, block: 'capex', was: 'Investition' }); });
    (P.positionen || []).forEach(function (p) { if (p && p.saetze) mitSaetzen.push({ x: p, block: p.block, was: 'Position' }); });
    mitSaetzen.forEach(function (m) { m.name = m.was + ' ' + (m.x.name || m.x.id); satzObjekt(m.x.saetze, 'Sätze ' + m.name); });
    var jahreListe = [undefined].concat(Object.keys(jahreS).sort());
    function summenOk(s, was, j) {
      var g = num(s.gewinn) + num(s.risiko) + num(s.hv) + num(s.bu) + num(s.nl), wann = j ? ' ' + j : '';
      if (g >= 1) fehler.push(was + wann + ': Gewinn, Risiko und Umlagen ergeben zusammen ' + pct(g) + '; ab 100 % ist kein Preis möglich');
      if (num(s.verhandlung) >= 1) fehler.push(was + wann + ': Verhandlungsaufschlag ab 100 % ist nicht möglich');
    }
    ['standard'].concat(BLOECKE).forEach(function (b) {
      if (b !== 'standard' && !S[b]) return;
      jahreListe.forEach(function (j) { summenOk(saetze(P, b === 'standard' ? '_' : b, j), 'Sätze ' + b, j); });
    });
    mitSaetzen.forEach(function (m) { jahreListe.forEach(function (j) { summenOk(saetze(P, m.block, j, m.x.saetze), 'Sätze ' + m.name, j); }); });
    zahl(P.zielmarge, 'Ziel-EBITA-Marge'); zahl(P.gpMindest, 'Mindest-GP-Marge');
    function stellenOk(v, was) { if (v !== undefined && v !== null && !(typeof v === 'number' && v >= 0 && v <= 4 && v % 1 === 0)) fehler.push(was + ': Nachkommastellen ganzzahlig von 0 bis 4'); }
    stellenOk(P.nachkommastellen, 'Preise');
    (P.preise || []).forEach(function (p) { stellenOk(p.nachkommastellen, 'Preisbaustein ' + (p.name || p.id)); });
    var AB = P.abruf || {}; zahl(AB.gemeinkosten, 'Abruf Gemeinkostenzuschlag'); if (typeof AB.gemeinkosten === 'number' && AB.gemeinkosten < 0) fehler.push('Abruf Gemeinkostenzuschlag: negativ');
    var K = P.kalender || {};
    ['urlaub', 'freistellung', 'krankheit', 'stundenTag', 'kundenAT', 'azSchicht'].forEach(function (f) { zahl(K[f], 'Kalender ' + f); });
    // Teiler der Stundenrechnung: 0 ergäbe unendliche Schichten bzw. Stundensätze
    ['stundenTag', 'kundenAT', 'azSchicht'].forEach(function (f) { if (typeof K[f] === 'number' && !(K[f] > 0)) fehler.push('Kalender ' + f + ': muss größer als 0 sein'); });
    if (K.overhead && typeof K.overhead.stundenTag === 'number' && !(K.overhead.stundenTag > 0)) fehler.push('Kalender indirektes Personal stundenTag: muss größer als 0 sein');
    // Jahreszahlen sind ganze Zahlen (Abschreibung und Einsatz laufen jahresweise)
    (P.capex || []).forEach(function (c, i) { ['vonJahr', 'bisJahr', 'einsatzBisJahr'].forEach(function (f) { if (c && typeof c[f] === 'number' && c[f] !== Math.round(c[f])) fehler.push('Investition ' + (c.name || i + 1) + ' ' + f + ': keine ganze Jahreszahl'); }); });
    zahl(K.feiertage, 'Kalender Feiertage', true); zahl(K.inflation, 'Kalender Inflation', true);
    var L = P.lohn || {};
    Object.keys(L.tarif || {}).forEach(function (lg) { zahl(L.tarif[lg], 'Tarif Lohngruppe ' + lg, true); });
    Object.keys(L.steigerung || {}).forEach(function (lg) { zahl(L.steigerung[lg], 'Steigerung Lohngruppe ' + lg, true); });
    ['steigerungStandard', 'steigerungOverhead', 'praemien', 'svAG', 'uvAG', 'lohnnebengemeinkosten'].forEach(function (f) { zahl(L[f], 'Lohn ' + f); });
    if (typeof L.uvAG === 'number' && typeof L.svAG === 'number' && L.uvAG > L.svAG) fehler.push('Lohn: Unfallversicherung größer als die Sozialversicherung des Arbeitgebers');
    pruefePause(L, fehler);
    Object.keys((P.schichtzonen || {}).steuerfrei || {}).forEach(function (z) { zahl(P.schichtzonen.steuerfrei[z], 'Schichtzonen steuerfrei ' + z); });
    // jede verwendete Zone braucht einen Zuschlag, sonst rechnete sie still mit 0 (gleiche Regel wie im Schema)
    var SZ = P.schichtzonen || {}, ohneZ = {};
    (Array.isArray(SZ.zonen) ? SZ.zonen : []).forEach(function (z) { (Array.isArray(z) ? z : []).forEach(function (x) { if (typeof x === 'string' && x && !(SZ.zuschlaege && typeof SZ.zuschlaege === 'object' && Object.prototype.hasOwnProperty.call(SZ.zuschlaege, x))) ohneZ[x] = 1; }); });
    if (Object.keys(ohneZ).length) fehler.push('Schichtzonen: kein Zuschlag für Zone ' + Object.keys(ohneZ).sort().join(', '));
    var sms = {}, smLeer = {};
    (P.schichtmodelle || []).forEach(function (m) {
      if (!m || !m.id) return; sms[m.id] = 1;
      var b = Array.isArray(m.belegung) ? m.belegung : [], st = 0;
      b.forEach(function (t) { (Array.isArray(t) ? t : []).forEach(function (x) { st += typeof x === 'number' && x > 0 ? x : 0; }); });
      if (!(st > 0)) smLeer[m.id] = m.name || m.id;
    });
    var persIds = eindeutig(P.personal, 'Personal'), geraetIds = {};
    (P.positionen || []).forEach(function (x) { if (x && x.id && x.block === 'opex') geraetIds[x.id] = 1; });
    (P.capex || []).forEach(function (x) { if (x && x.id) geraetIds[x.id] = 1; });
    ['ffzAuslastung', 'ffzBetriebskosten', 'ffzSchichten'].forEach(function (f) { zahl(AB[f], 'Abruf ' + f); if (typeof AB[f] === 'number' && AB[f] < 0) fehler.push('Abruf ' + f + ': negativ'); });
    if (typeof AB.ffzAuslastung === 'number' && (AB.ffzAuslastung === 0 || AB.ffzAuslastung > 1)) fehler.push('Abruf Auslastung der Flurförderzeuge: über 0 und höchstens 100 %');
    (P.personal || []).forEach(function (f) {
      var n = 'Personal ' + (f.name || f.id);
      zahl(f.zulage, n + ' Zulage'); zahl(f.fteNetto, n + ' FTE', true); zahl(f.fteBrutto, n + ' Brutto-FTE', true); zahl(f.schichtzuschlag, n + ' Schichtzuschlag', true); zahl(f.schichtzuschlagSteuerfrei, n + ' steuerfreier Schichtzuschlag', true); zahl(f.pausenStunden, n + ' Pausenstunden', true);
      if (f.schichtmodell && !sms[f.schichtmodell]) fehler.push(n + ': Schichtmodell ' + f.schichtmodell + ' fehlt');
      // R3: Bruttofaktor aus einem leeren Wochenraster wäre −1 und die Funktion kostete 0 €
      else if (f.schichtmodell && smLeer[f.schichtmodell] && f.herkunft !== 'fremd' && (f.fteBrutto === undefined || f.fteBrutto === null))
        fehler.push(n + ': Schichtmodell ' + smLeer[f.schichtmodell] + ' hat keine belegten Stunden; ohne Brutto-FTE aus der Übergabe kostete die Funktion 0 €');
      if (f.herkunft !== undefined && HERKUNFT.indexOf(f.herkunft) < 0) { fehler.push(n + ': Herkunft „' + f.herkunft + '“ unbekannt (' + HERKUNFT.join(', ') + ')'); return; }
      if (f.herkunft === 'fremd') {
        zahl(f.stundensatz, n + ' Stundensatz', true); zahl(f.steigerung, n + ' Steigerung', true); zahl(f.stunden, n + ' Einsatzstunden', true); zahl(f.zuschlag, n + ' Zuschlag');
        var s0 = f.stundensatz;
        if (j0 !== null && (s0 === undefined || s0 === null || (typeof s0 === 'object' && s0[j0] === undefined))) fehler.push(n + ': Stundensatz des Dienstleisters im Startjahr ' + j0 + ' fehlt');
        if ((f.stunden === undefined || f.stunden === null) && (f.fteBrutto === undefined || f.fteBrutto === null) && (f.fteNetto === undefined || f.fteNetto === null)) fehler.push(n + ': Einsatzstunden oder FTE fehlen');
        return;
      }
      zahl(f.stunden, n + ' Einsatzstunden', true);
      if (f.bedarf !== undefined && f.bedarf !== null && f.bedarf !== '' && BEDARF.indexOf(f.bedarf) < 0) fehler.push(n + ': Bedarf „' + f.bedarf + '“ unbekannt (' + BEDARF.join(', ') + ')');
      else if ((f.bedarf === 'brutto' || f.bedarf === 'pzt') && !hatWert(f.fteBrutto)) fehler.push(n + ': Brutto-FTE fehlen (Bedarf ' + f.bedarf + ')');
      else if (f.bedarf === 'stunden' && !hatWert(f.stunden)) fehler.push(n + ': Einsatzstunden fehlen (Bedarf stunden)');
      else if (f.bedarf === 'netto' && !hatWert(f.fteNetto)) fehler.push(n + ': FTE netto fehlen (Bedarf netto)');
      if (f.lg === undefined || f.lg === null || f.lg === '') { fehler.push(n + ': Lohngruppe fehlt'); return; }
      var t = (L.tarif || {})[f.lg];
      if (j0 !== null && (t === undefined || t === null || jahresWert(t, j0, undefined) === undefined)) fehler.push(n + ': Tarif für Lohngruppe ' + f.lg + ' im Startjahr ' + j0 + ' fehlt');
    });
    eindeutig(P.overhead, 'Indirekte Personalkosten');
    (P.overhead || []).forEach(function (f) { var n = 'Indirekte Personalkosten ' + (f.name || f.id); zahl(f.jahresgehalt, n + ' Jahresgehalt'); zahl(f.zuschlag, n + ' Zuschlag'); zahl(f.fte, n + ' FTE', true); });
    zahl((P.kapital || {}).zins, 'Kapital Zins'); zahl((P.kapital || {}).wartung, 'Kapital Wartung'); zahl((P.kapital || {}).gwgGrenze, 'Kapital GWG-Grenze');
    var AN = P.angebot || {};
    zahl(AN.kurs, 'Angebot Wechselkurs');
    if (typeof AN.kurs === 'number' && !(AN.kurs > 0)) fehler.push('Angebot: Wechselkurs muss größer als 0 sein');
    var KO = (P.kalender || {}).overhead || {};
    ['urlaub', 'freistellung', 'krankheit', 'stundenTag'].forEach(function (f) { zahl(KO[f], 'Kalender indirektes Personal ' + f); });
    eindeutig(P.capex, 'Investition');
    (P.capex || []).forEach(function (c) { pruefeInvestition(c, zahl, fehler); });
    eindeutig(P.positionen, 'Position');
    (P.positionen || []).forEach(function (p) {
      var n = 'Position ' + (p.name || p.id);
      zahl(p.preisMonat, n + ' Preis je Monat'); zahl(p.menge, n + ' Menge', true); zahl(p.vorlaufMonate, n + ' Vorlauf');
      pruefeBezug(p, n, P.zeitraum || {}, fehler);
      if (POS_BLOECKE.indexOf(p.block) < 0) fehler.push(n + ': Kostenblock „' + p.block + '“ unbekannt (' + POS_BLOECKE.join(', ') + ')');
      if (p.art !== undefined && (p.block !== 'opex' || OPEX_ARTEN.indexOf(p.art) < 0)) fehler.push(n + ': Art „' + p.art + '“ gibt es nur bei OPEX (' + OPEX_ARTEN.join(', ') + ')');
    });
    var KF = P.kundenformat;
    if (KF) {
      if (KF.ausweis !== undefined && AUSWEIS.indexOf(KF.ausweis) < 0) fehler.push('Kundenformat: Regel für den Kostenausweis „' + KF.ausweis + '“ unbekannt (' + AUSWEIS.join(', ') + ')');
      Object.keys(KF.saetze || {}).forEach(function (k) { var v = KF.saetze[k]; zahl(v, 'Kundenformat Satz ' + k); if (typeof v === 'number' && v < 0) fehler.push('Kundenformat Satz ' + k + ': negativ'); });
      if (KF.ausweis === 'kundensaetze' && !Object.keys(KF.saetze || {}).length) fehler.push('Kundenformat: Ausweis mit Kundensätzen braucht mindestens einen Satz (saetze.standard)');
    }
    var I = P.implementierung || {}, fnIds = {};
    Object.keys(I.monateBlock || {}).forEach(function (b) {
      if (b !== 'opex' && b !== 'miete') fehler.push('Implementierung: Monate je Block nur für opex und miete, nicht „' + b + '“');
      zahl(I.monateBlock[b], 'Implementierung Monate ' + b);
    });
    (P.personal || []).concat(P.overhead || []).forEach(function (f) { if (f) fnIds[f.id] = 1; });
    (I.team || []).forEach(function (t, i) {
      var n = 'Implementierungsteam ' + (t.name || i + 1);
      zahl(t.mannwochen, n + ' Mann-Wochen'); zahl(t.wochenstunden, n + ' Wochenstunden'); zahl(t.stundensatz, n + ' Stundensatz');
      if (t.funktion !== undefined && !fnIds[t.funktion]) fehler.push(n + ': Funktion „' + t.funktion + '“ gibt es nicht im direkten oder indirekten Personal');
      if (t.funktion === undefined && t.stundensatz === undefined) hinweise.push(n + ': weder Funktion noch Stundensatz, Kosten 0');
    });
    pruefeVerrechnung(I, 'Implementierung', fehler); pruefeVerrechnung(I.abschluss || {}, 'Implementierung Vertragsende', fehler);
    if (P.preisregel !== undefined && REGELN.indexOf(P.preisregel) < 0) fehler.push('Preisregel „' + P.preisregel + '“ unbekannt (' + REGELN.join(', ') + ')');
    var F = P.preisformel || {};
    zahl(F.personalanteil, 'Preisformel Personalanteil'); zahl(F.abschlag, 'Preisformel Abschlag'); zahl(F.lohnsteigerung, 'Preisformel Lohnsteigerung', true); zahl(F.inflation, 'Preisformel Inflation', true);
    var pbIds = eindeutig(P.preise, 'Preisbaustein'), gruppen = {};
    (P.preise || []).forEach(function (p) {
      var n = 'Preisbaustein ' + (p.name || p.id);
      zahl(p.mengen, n + ' Menge', true); zahl(p.mindestmengen, n + ' Mindestmenge', true); zahl(p.preisVonHand, n + ' Preis von Hand', true);
      if (p.art !== undefined && ARTEN.indexOf(p.art) < 0) fehler.push(n + ': Abrechnungsart „' + p.art + '“ unbekannt (' + ARTEN.join(', ') + ')');
      if (p.status !== undefined && STATUS.indexOf(p.status) < 0) fehler.push(n + ': Mengenstatus „' + p.status + '“ unbekannt (' + STATUS.join(', ') + ')');
      if (p.preisregel !== undefined && REGELN.indexOf(p.preisregel) < 0) fehler.push(n + ': Preisregel „' + p.preisregel + '“ unbekannt (' + REGELN.join(', ') + ')');
      if (p.bezug) {
        if (!pbIds[p.bezug.id]) fehler.push(n + ': Bezug auf unbekannten Preisbaustein ' + p.bezug.id);
        else if (p.bezug.id === p.id) fehler.push(n + ': Bezug auf sich selbst');
        zahl(p.bezug.prozent, n + ' Bezug Prozent'); zahl(p.bezug.aufschlag, n + ' Bezug Aufschlag');
      }
      if (p.funktion && !persIds[p.funktion]) fehler.push(n + ': Funktion ' + p.funktion + ' fehlt im Personal');
      if (p.geraet && !geraetIds[p.geraet]) fehler.push(n + ': Gerät ' + p.geraet + ' fehlt unter Betrieb & Leasing oder Investitionen');
      if (p.geraet && p.funktion) fehler.push(n + ': entweder Funktion (Stundensatz Personal) oder Gerät (Regiesatz)');
      if (p.status === 'abruf' && !p.funktion && !p.geraet && !p.bezug && (p.preisVonHand === undefined || p.preisVonHand === null)) fehler.push(n + ': Abrufposition ohne Preisquelle (Funktion für den Stundensatz, Gerät für den Regiesatz, Bezug oder Preis von Hand)');
      (Array.isArray(p.baender) ? p.baender : (p.baender ? [null] : [])).forEach(function (b, i) {
        if (!b || typeof b.von !== 'number' || typeof b.bis !== 'number' || b.von < 0 || b.bis < b.von) fehler.push(n + ': Band ' + (i + 1) + ' braucht von ≤ bis als Anteil der Planmenge');
      });
      pruefeStaffel(p, n, fehler);
      if (p.gruppe) (gruppen[p.gruppe] = gruppen[p.gruppe] || []).push(p);
    });
    Object.keys(gruppen).forEach(function (g) { if (gruppen[g].filter(function (p) { return p.aktiv === true; }).length > 1) fehler.push('Alternativgruppe ' + g + ': mehr als eine Position aktiv'); });
    var posIds = {};
    [].concat(P.personal || [], P.overhead || [], P.capex || [], P.positionen || []).forEach(function (x) { if (x && x.id) posIds[x.id] = 1; });
    posIds.implementierung = 1; posIds.abschluss = 1;
    Object.keys(P.verteilung || {}).forEach(function (id) {
      var v = P.verteilung[id] || {}, n = 'Verteilung ' + id;
      if (!posIds[id]) hinweise.push(n + ': keine Kostenposition mit dieser Kennung');
      zahl(v.fix, n + ' Fixanteil'); zahl(v.mindest, n + ' Mindestbesetzung'); zahl(v.stufe, n + ' Stufe');
      if (typeof v.fix === 'number' && (v.fix < 0 || v.fix > 1)) fehler.push(n + ': Fixanteil außerhalb 0–100 %');
      if (v.schluessel !== undefined && SCHLUESSEL.indexOf(v.schluessel) < 0) fehler.push(n + ': Schlüssel ' + v.schluessel + ' unbekannt (' + SCHLUESSEL.join(', ') + ')');
      if (v.schluessel && v.wie) fehler.push(n + ': entweder Schlüssel oder „wie Kostenposition“');
      if ((v.schluessel || v.wie) && (v.anteile || v.treiber)) fehler.push(n + ': Schlüssel und feste Anteile oder Treiber zugleich');
      if (v.wie !== undefined) {
        if (!posIds[v.wie] || v.wie === 'implementierung' || v.wie === 'abschluss') fehler.push(n + ': „wie“ verweist auf unbekannte Kostenposition ' + v.wie);
        else { var weg = {}, w = id; while (w && P.verteilung[w] && P.verteilung[w].wie && !weg[w]) { weg[w] = 1; w = P.verteilung[w].wie; } if (weg[w]) fehler.push(n + ': „wie“ ergibt einen Kreis'); }
      }
      ['anteile', 'treiber', 'korrektur'].forEach(function (f) {
        Object.keys(v[f] || {}).forEach(function (pb) {
          zahl(v[f][pb], n + ' ' + f + ' ' + pb);
          if (!pbIds[pb] && !(id === 'implementierung' && pb === 'implementierung')) fehler.push(n + ': ' + f + ' verweist auf unbekannten Preisbaustein ' + pb);
        });
      });
    });
    // R5: Mengen, FTE, Stunden, Tarife und Preise sind nicht negativ; Investitionen brauchen ihre Abschreibungsjahre
    function nichtNeg(v, pfad) {
      if (typeof v === 'number') { if (v < 0) fehler.push(pfad + ': darf nicht negativ sein'); return; }
      if (v && typeof v === 'object' && !Array.isArray(v)) Object.keys(v).forEach(function (k) { if (typeof v[k] === 'number' && v[k] < 0) fehler.push(pfad + ' ' + k + ': darf nicht negativ sein'); });
    }
    (P.preise || []).forEach(function (p) { if (!p) return; var n = 'Preisbaustein ' + (p.name || p.id); nichtNeg(p.mengen, n + ' Planmenge'); nichtNeg(p.mindestmengen, n + ' Mindestmenge'); nichtNeg(p.preisVonHand, n + ' Preis von Hand'); });
    (P.personal || []).forEach(function (f) { if (!f) return; var n = 'Personal ' + (f.name || f.id); nichtNeg(f.fteNetto, n + ' FTE'); nichtNeg(f.fteBrutto, n + ' Brutto-FTE'); nichtNeg(f.stunden, n + ' Einsatzstunden'); nichtNeg(f.pausenStunden, n + ' Pausenstunden'); nichtNeg(f.stundensatz, n + ' Stundensatz'); });
    (P.overhead || []).forEach(function (f) { if (!f) return; var n = 'Indirekte Personalkosten ' + (f.name || f.id); nichtNeg(f.fte, n + ' FTE'); nichtNeg(f.jahresgehalt, n + ' Jahresgehalt'); });
    Object.keys((P.lohn || {}).tarif || {}).forEach(function (lg) { nichtNeg(P.lohn.tarif[lg], 'Tarif LG ' + lg); });
    (P.positionen || []).forEach(function (p) { if (!p) return; var n = 'Position ' + (p.name || p.id); nichtNeg(p.menge, n + ' Menge'); nichtNeg(p.preisMonat, n + ' Preis je Monat'); });
    (P.capex || []).forEach(function (c) {
      if (!c) return; var n = 'Investition ' + (c.name || c.id);
      ['preis', 'menge', 'restwert', 'nutzungsdauer'].forEach(function (k) { nichtNeg(c[k], n + ' ' + k); });
      if (ohneAbschreibung(c)) fehler.push(n + ': erstes und letztes Jahr der Abschreibung fehlen; ohne sie kostet die Investition 0 €');
    });
    ((P.implementierung || {}).team || []).forEach(function (t) { if (t) nichtNeg(t.mannwochen, 'Implementierungsteam ' + (t.name || '') + ' Mann-Wochen'); });
    return { fehler: fehler, hinweise: hinweise };
  }

  // ───────────── Kostenträgerrechnung (Abschnitt 5) ─────────────

  // Abrechnungsmenge je Jahr aus der Abrechnungsart; mengen übersteuern immer
  function abrechnungsmengen(p, ctx, ach) {
    var m = {};
    ach.jahre.forEach(function (j, i) {
      if (p.mengen !== undefined && p.mengen !== null) m[j] = num(wertJahr(ctx, p.mengen, j, 0, (p.name || p.id) + ' Menge'));
      else if (p.art === 'monat') m[j] = ach.monate[j];
      else if (p.art === 'jahr' || p.art === 'aufwand') m[j] = ach.monate[j] / 12;
      else if (p.art === 'einmal') m[j] = i === 0 ? 1 : 0;
      else m[j] = 0;
    });
    return m;
  }

  // Preisbausteine mit Status, Alternativgruppe und Abrechnungsmengen; die Implementierung wird ein eigener Kostenträger (Nr. 2)
  function preisbausteine(P, ctx, ach, einmalig) {
    var vt = {}, liste = [], ids = {}, gruppen = {};
    Object.keys(P.verteilung || {}).forEach(function (k) { vt[k] = P.verteilung[k]; });
    (P.preise || []).forEach(function (p) { var q = {}; Object.keys(p).forEach(function (k) { q[k] = p[k]; }); liste.push(q); ids[q.id] = q; });
    if (!ctx.excel) einmalpreise(P, ach, einmalig, vt, ids).forEach(function (q) { liste.push(q); ids[q.id] = q; });
    vt.umlaufvermoegen = { schluessel: 'kosten' }; vt.massnahmen = { schluessel: 'kosten' };
    liste.forEach(function (p) { if (p.gruppe) (gruppen[p.gruppe] = gruppen[p.gruppe] || []).push(p); });
    liste.forEach(function (p) {
      p.art = p.art || 'stueck'; p.status = p.status || 'plan'; p.preisregel = p.preisregel || P.preisregel || 'festpreis';
      var g = p.gruppe ? gruppen[p.gruppe] : null;
      p.aktiv = !g ? p.aktiv !== false : (g.some(function (x) { return x.aktiv === true; }) ? p.aktiv === true : g[0] === p);
      p.mengenPlan = abrechnungsmengen(p, ctx, ach);
      p.imLaufzeitumsatz = p.status === 'plan' && p.aktiv && !p.option;
      p.getrennt = p.imLaufzeitumsatz ? null : (p.option ? 'option' : (!p.aktiv ? 'alternative' : p.status));
      p.quelle = p.preisVonHand !== undefined && p.preisVonHand !== null ? 'hand' : (p.staffel && !ctx.excel ? 'staffel' : p.bezug ? 'bezug' : (p.status === 'abruf' && p.funktion ? 'stundensatz' : (p.status === 'abruf' && p.geraet ? 'regiesatz' : 'kalkulation')));
    });
    return { liste: liste, ids: ids, vt: vt };
  }

  // Kostenfaktor einer Kostenposition bei veränderter Menge (Treiber, Nr. 3 und 4): Die Ressource (FTE, Stück, Menge) folgt dem
  // Treibervolumen Σ Gewicht × Menge, in ganzen Stufen und nie unter der Mindestbesetzung. scen = null steht für Menge 0 (Fixanteil).
  // Ohne Treiber, aber mit gesetztem Fixanteil folgt der variable Teil linear der Menge der zugeordneten Preisbausteine (nach Anteil
  // gewichtet). Ohne beides gilt die Position als fix.
  function kostenFaktor(x, v, plan, scen, j) {
    if (scen === plan) return 1;
    // Verbrauch je Einheit (Nr. 80) folgt der Menge seines Preisbausteins; mindestens die vereinbarte Abnahme (Nr. 81)
    if (x.folgt) { var p0 = num((plan[x.folgt] || {})[j]); return p0 > 0 ? (scen ? num((scen[x.folgt] || {})[j]) / p0 : 0) : 1; }
    if (!v) return 1;
    var f = treiberFaktor(x, v, plan, scen, j);
    return x.mindestKosten && x.kosten[j] > 0 ? Math.max(f, Math.min(1, num(x.mindestKosten[j]) / x.kosten[j])) : f;
  }
  // Ohne Treiber: der variable Teil folgt linear der Menge
  function fixanteilFaktor(v, plan, scen, j) {
    if (typeof v.fix !== 'number' || v.fix >= 1 || !v.anteile) return 1;
    var sa = 0, sr = 0;
    Object.keys(v.anteile).forEach(function (id) {
      var a = num(v.anteile[id]), m0 = num((plan[id] || {})[j]);
      if (a > 0 && m0 > 0) { sa += a; sr += a * (scen ? num((scen[id] || {})[j]) / m0 : 0); }
    });
    return sa > 0 ? v.fix + (1 - v.fix) * sr / sa : 1;
  }
  // Treiber und gesetzter Fixanteil (Nr. 91): Der fixe Teil bleibt, nur der Rest folgt dem Treibervolumen
  function treiberFaktor(x, v, plan, scen, j) {
    if (!v.treiber) return fixanteilFaktor(v, plan, scen, j);
    var f = volumenFaktor(x, v, plan, scen, j);
    return typeof v.fix === 'number' ? v.fix + (1 - v.fix) * f : f;
  }
  // Mindestbesetzung aus dem Prozesszeitentool (Nr. 93): Anteil der Einsatzstunden, der bei jeder Menge bleibt; ein Wert in der Verteilung geht vor
  function mindestJeJahr(f, jahre) {
    var M = f.mindestbesetzungStunden, a = {}; if (!M) return null;
    jahre.forEach(function (j) { var h = num(wieVorjahr(f.stunden, j, jahre, 0)); a[j] = h > 0 ? Math.min(1, num(wieVorjahr(M, j, jahre, 0)) / h) : 0; });
    return a;
  }
  function volumenFaktor(x, v, plan, scen, j) {
    var f = stufenFaktor(x, v, plan, scen, j), eigen = v.mindest !== undefined && v.mindest !== null;
    return x.mindestAnteil && !eigen ? Math.max(f, num(x.mindestAnteil[j])) : f;
  }
  function stufenFaktor(x, v, plan, scen, j) {
    var d0 = 0, d1 = 0;
    Object.keys(v.treiber).forEach(function (id) { var w = num(v.treiber[id]); d0 += w * num((plan[id] || {})[j]); if (scen) d1 += w * num((scen[id] || {})[j]); });
    if (!x.ressource) return typeof v.fix === 'number' && d0 > 0 ? d1 / d0 : 1;
    var r0 = num(x.ressource[j]);
    if (!(d0 > 0) || !(r0 > 0)) return 1;
    var st = v.stufe !== undefined && v.stufe !== null ? num(v.stufe) : (x.typ === 'position' || x.typ === 'fremdpersonal' ? 0 : 1), mind = num(v.mindest);
    function stufen(r) { return Math.max(mind, st > 0 ? Math.ceil(r / st - 1e-9) * st : r); }
    var s0 = stufen(r0);
    if (!(s0 > 0)) return 1;
    // R7: Die Kosten des Plans beruhen auf r0 (ungerundet); unter die Mindestbesetzung fällt auch das Szenario nicht
    var fak = stufen(r0 * d1 / d0) / s0;
    return mind > 0 ? Math.max(fak, Math.min(1, mind / r0)) : fak;
  }

  // Anteile je Preisbaustein: fest (anteile) oder aus Treibern (Gewicht × Menge des Jahres), plus sichtbare Korrektur von Hand
  function anteileJahr(v, scen, j) {
    var a = {}, s = 0;
    if (v.anteile) Object.keys(v.anteile).forEach(function (id) { a[id] = num(v.anteile[id]); });
    else if (v.treiber) {
      Object.keys(v.treiber).forEach(function (id) { a[id] = num(v.treiber[id]) * num((scen[id] || {})[j]); s += a[id]; });
      if (!(s > 0)) { s = 0; Object.keys(v.treiber).forEach(function (id) { a[id] = num(v.treiber[id]); s += a[id]; }); }
      if (s > 0) Object.keys(a).forEach(function (id) { a[id] /= s; });
    }
    if (v.korrektur) Object.keys(v.korrektur).forEach(function (id) { a[id] = (a[id] || 0) + num(v.korrektur[id]); });
    return a;
  }

  var UMLAGEN = ['hv', 'bu', 'nl'];
  var A_FELDER = ['ohneRisiko', 'kosten', 'fix', 'personal', 'fest', 'umsatzMitV', 'umsatzOhneV', 'umsatzMitVFix', 'umsatzOhneVFix', 'gewinn', 'risiko', 'umlagen', 'hv', 'bu', 'nl', 'verhandlung', 'zinsen', 'umsatzIst'];
  function leer() { var a = { bloecke: {} }; A_FELDER.forEach(function (f) { a[f] = 0; }); return a; }

  // CBD: Kosten je Kostenposition und Jahr auf die Kostenträger; Zuschläge im Hundert mit den Sätzen des Kostenblocks (Mischsatz je Kostenträger)
  // detail = true hält zusätzlich je Kostenträger und Jahr die Anteile jeder Kostenposition fest (für die CBD-Tabelle)
  var D_FELDER = ['kosten', 'fix', 'gewinn', 'risiko', 'hv', 'bu', 'nl', 'verhandlung', 'umsatzOhneV', 'umsatzMitV', 'ressource'];

  // Schlüssel für Gemeinkosten (Sammelverteilung): Anteile je Jahr aus der Planverteilung der direkt verteilten Kostenpositionen.
  // schluessel 'personal': im Verhältnis der direkten Personalkosten (Personal direkt, Fremdpersonal, ohne Overhead) je
  // Preisbaustein, wie ein Lohnzuschlag;
  // 'kosten': im Verhältnis aller direkt verteilten Kosten (Einzelkosten); wie: dieselben Anteile wie die genannte Kostenposition.
  // Basis sind die Preisbausteine im Laufzeitumsatz ohne automatischen Einmalpreis, gerechnet mit der Planmenge: Geschlüsselte
  // Kosten wandern bei anderen Mengen nicht mit (keine Proportionalisierung fixer Kosten); den variablen Teil steuert der Fixanteil.
  // Ein Jahr ohne Basis nimmt die Anteile über die Laufzeit.
  var SCHLUESSEL = ['personal', 'kosten', 'stunden'];
  function sammle(b, wert, a, ziel) { Object.keys(a).forEach(function (id) { if (ziel[id]) b[id] = (b[id] || 0) + wert * a[id]; }); }
  function geschluesselt(v) { return !!v && (!!v.schluessel || !!v.wie); }
  function schluesselAnteile(ach, alle, vt, liste, plan) {
    var K = {}, basis = { personal: {}, kosten: {}, stunden: {} }, ziel = {};
    if (!alle.some(function (x) { return geschluesselt(vt[x.id]); })) return K;
    liste.forEach(function (p) { if (p.imLaufzeitumsatz && !p.auto) ziel[p.id] = 1; });
    ach.jahre.forEach(function (j) {
      var bp = basis.personal[j] = {}, bk = basis.kosten[j] = {}, bs = basis.stunden[j] = {};
      alle.forEach(function (x) {
        var v = vt[x.id]; if (!v || geschluesselt(v) || !x.kosten[j]) return;
        var a = anteileJahr(v, plan, j), direkt = x.typ === 'personal' || x.typ === 'fremdpersonal';   // direkte Löhne, ohne Overhead
        sammle(bk, x.kosten[j], a, ziel);
        if (direkt) { sammle(bp, x.kosten[j], a, ziel); sammle(bs, einsatzstunden(x, j, ach), a, ziel); }
      });
    });
    function norm(m) { var s = 0, o = {}; Object.keys(m).forEach(function (id) { if (m[id] > 0) s += m[id]; }); if (s > 0) Object.keys(m).forEach(function (id) { if (m[id] > 0) o[id] = m[id] / s; }); return o; }
    SCHLUESSEL.forEach(function (b) {
      var ges = {}; ach.jahre.forEach(function (j) { Object.keys(basis[b][j]).forEach(function (id) { ges[id] = (ges[id] || 0) + basis[b][j][id]; }); });
      var gn = norm(ges);
      ach.jahre.forEach(function (j) { var n = norm(basis[b][j]); basis[b][j] = Object.keys(n).length ? n : gn; });
    });
    function aufloesen(id, j, weg) {
      var v = vt[id], a = {};
      if (!v) return a;
      if (!geschluesselt(v)) return anteileJahr(v, plan, j);
      if (v.schluessel) { var b = basis[v.schluessel] && basis[v.schluessel][j] || {}; Object.keys(b).forEach(function (pb) { a[pb] = b[pb]; }); }
      else if (!weg[v.wie]) { weg[v.wie] = 1; a = aufloesen(v.wie, j, weg); }   // ein Kreis bleibt leer (pruefe meldet ihn)
      if (v.korrektur) Object.keys(v.korrektur).forEach(function (pb) { a[pb] = (a[pb] || 0) + num(v.korrektur[pb]); });
      return a;
    }
    alle.forEach(function (x) {
      if (!geschluesselt(vt[x.id])) return;
      K[x.id] = {}; ach.jahre.forEach(function (j) { var weg = {}; weg[x.id] = 1; K[x.id][j] = aufloesen(x.id, j, weg); });
    });
    return K;
  }

  // Teil der Kosten, der bei Menge 0 bliebe
  function fixeKosten(x, v, plan, j, kosten) {
    if (typeof v.fix === 'number' && !x.folgt && !v.treiber) return v.fix * x.kosten[j];
    return v.treiber || x.folgt ? x.kosten[j] * kostenFaktor(x, v, plan, null, j) : kosten;
  }
  function cbd(P, ach, alle, vt, liste, plan, scen, detail) {
    var A = {}, rest = [], K = schluesselAnteile(ach, alle, vt, liste, plan);
    liste.forEach(function (p) { A[p.id] = {}; ach.jahre.forEach(function (j) { A[p.id][j] = leer(); if (detail) A[p.id][j].pos = {}; }); });
    alle.forEach(function (x) {
      var v = vt[x.id], r = { id: x.id, name: x.name, zugeordnet: !!v, kosten: 0, umsatzMitV: 0, umsatzOhneV: 0, anteil: v ? 0 : 1 };
      ach.jahre.forEach(function (j) {
        var ve = v && K[x.id] ? { fix: v.fix, anteile: K[x.id][j] } : v;   // geschlüsselt: aufgelöste Anteile des Jahres
        var kf = ve ? kostenFaktor(x, ve, plan, scen, j) : 1, kosten = x.kosten[j] * kf;
        if (!kosten) return;
        var fix = ve ? fixeKosten(x, ve, plan, j, kosten) : kosten;
        var s = saetzeX(P, x, j), z = zuschlag(kosten, s), zf = zuschlag(fix, s), a = ve ? anteileJahr(ve, scen, j) : {}, summe = 0;
        var pers = x.block === 'personal' || x.block === 'fremdpersonal', res = x.ressource ? num(x.ressource[j]) * kf : 0, fest = nichtIndexiert(x), zins = x.zinsen ? num(x.zinsen[j]) * kf : 0;
        Object.keys(a).forEach(function (id) {
          var t = A[id] && A[id][j], q = a[id];
          if (!t) return;
          summe += q;
          t.zinsen += zins * q; t.kosten += kosten * q; t.fix += fix * q; if (pers) t.personal += kosten * q; if (fest) t.fest += kosten * q;
          if (s.istkosten) t.umsatzIst += z.umsatzMitV * q;
          t.umsatzMitV += z.umsatzMitV * q; t.umsatzOhneV += z.umsatzOhneV * q; t.umsatzMitVFix += zf.umsatzMitV * q; t.umsatzOhneVFix += zf.umsatzOhneV * q;
          t.ohneRisiko += z.ohneRisiko * q; t.gewinn += z.gewinn * q; t.risiko += z.risiko * q; t.umlagen += z.umlagen * q; UMLAGEN.forEach(function (f) { t[f] += z[f] * q; }); t.verhandlung += z.verhandlung * q;
          t.bloecke[x.block] = (t.bloecke[x.block] || 0) + kosten * q;
          if (detail) {
            var d = t.pos[x.id] = t.pos[x.id] || {};
            D_FELDER.forEach(function (f) { d[f] = (d[f] || 0) + (f === 'fix' ? fix : f === 'ressource' ? res : z[f]) * q; });
          }
        });
        var o = 1 - summe;
        if (Math.abs(o) > 1e-9) { r.kosten += kosten * o; r.umsatzMitV += z.umsatzMitV * o; r.umsatzOhneV += z.umsatzOhneV * o; r.anteil = o; }
      });
      if (Math.abs(r.umsatzMitV) > 1e-6) rest.push(r);
    });
    return { A: A, rest: rest, K: K };
  }

  // Kosten, die über die Laufzeit nicht steigen: Investitionen (AfA, Zinsen, Wartung), Positionen ohne Inflation (z. B. feste
  // Leasingraten), die Implementierung. Sie bilden den Festanteil der Gleitklausel.
  function nichtIndexiert(x) { return x.typ === 'capex' || x.typ === 'implementierung' || x.typ === 'kapitalbindung' || (x.typ === 'position' && !x.inflation); }

  // Preisindex für Gleitklausel und Kundenformel (Nr. 5). Gleitklausel als Kostenelementeklausel P = P0 × (a + b·L/L0 + c·V/V0):
  // Festanteil a (nicht indexiert), Personalanteil b am Lohnindex, Rest c am Inflationsindex. Personal- und Festanteil kommen aus der
  // Kostenstruktur des Preisbausteins, preisformel.personalanteil und .festanteil übersteuern. Kundenformel = nur der Personalanteil
  // gleitet, dazu ein kumulierter Produktivitätsabschlag je Jahr
  function preisIndex(P, ach, regel, personalanteil, festanteil) {
    var F = P.preisformel || {}, L = P.lohn || {}, infl = (P.kalender || {}).inflation, I = {}, lohn = 1, ver = 1;
    var a = typeof F.personalanteil === 'number' ? F.personalanteil : num(personalanteil), ab = num(F.abschlag);
    var f = Math.max(0, Math.min(1 - a, typeof F.festanteil === 'number' ? F.festanteil : num(festanteil)));
    ach.jahre.forEach(function (j, i) {
      if (i > 0) {
        lohn *= 1 + num(jahresWert(F.lohnsteigerung !== undefined ? F.lohnsteigerung : L.steigerungStandard, j, 0));
        ver *= 1 + num(F.inflation !== undefined ? jahresWert(F.inflation, j, 0) : wieVorjahr(infl, j, ach.jahre, 0));   // wie bei den Kosten
      }
      I[j] = regel === 'kunde' ? (1 + a * (lohn - 1)) * Math.pow(1 - ab, i) : f + a * lohn + (1 - a - f) * ver;
    });
    return I;
  }

  // Nachkommastellen eines Preises: je Preisbaustein, sonst je Projekt, sonst automatisch: Preise unter 10 € mit vier Stellen
  // (die Rundung auf Cent wiegt bei kleinen Stückpreisen und großen Mengen schwer, z. B. 1,6237 € × 770.000), sonst zwei.
  // Maßgeblich ist der höchste ungerundete Preis über die Jahre, damit ein Baustein in allen Jahren gleich viele Stellen hat.
  // Excel-Modus: Cent wie die V6.1.
  var STELLEN_GRENZE = 10;
  function stellen(P, ctx, p) {
    if (ctx.excel) return 2;
    if (typeof p.nachkommastellen === 'number') return p.nachkommastellen;
    if (typeof P.nachkommastellen === 'number') return P.nachkommastellen;
    var max = 0; Object.keys(p.roh || {}).forEach(function (j) { var r = p.roh[j]; if (typeof r === 'number' && Math.abs(r) > max) max = Math.abs(r); });
    return max < STELLEN_GRENZE ? 4 : 2;
  }

  // Preise je Jahr (ungerundet) aus dem verteilten Umsatz U und der Abrechnungsmenge m nach der Preisregel.
  // Festpreis: ein Preis über die Laufzeit; Jahr: Preis je Jahr; Gleitklausel/Kunde: Basispreis × Index, Summe wie kalkuliert
  function preisReihe(regel, U, m, jahre, I) {
    var sU = 0, sM = 0, sMI = 0, p = {};
    jahre.forEach(function (j) { sU += U[j]; sM += m[j]; if (I) sMI += m[j] * I[j]; });
    jahre.forEach(function (j) {
      if (regel === 'jahr') p[j] = m[j] ? U[j] / m[j] : null;
      else if (I) p[j] = sMI ? sU / sMI * I[j] : null;
      else p[j] = sM ? sU / sM : null;
    });
    return p;
  }

  // Umsatz je Jahr aus der Staffel eines Preisbausteins; mit Index (Gleitklausel, Kundenformel) steigen Stufenpreise und Grundpreis, gerundet
  function staffelUmsatz(P, p, mengen, I, ach) {
    ach = ach || zeitachse(P.zeitraum.sop, P.zeitraum.eop);
    var hoechst = Math.max.apply(null, p.staffel.stufen.map(function (s) { return num(s.preis); })), d = stellen(P, {}, { nachkommastellen: p.nachkommastellen, roh: { x: hoechst } });
    return ST.umsatz(p.staffel, mengen, { jahre: ach.jahre, monate: ach.monate, gewichte: monatsGewichte(P, ach), saison: hatSaison(p) ? p.saison : null,
      preis: I ? function (v, j) { return I[j] === 1 ? v : rundeStellen(v * I[j], d); } : null });
  }

  // Regiesatz eines Geräts (OPEX-Position oder Investition): Kosten je Jahr ÷ Anzahl ÷ Einsatzstunden × (1 + Betriebskosten).
  // Einsatzstunden = Arbeitstage des Kunden × Schichten × Stunden je Tag × Auslastung (V6.1: COCKPIT D19, D22, D21; OPEX AI5, AJ5:
  // Auslastung 40 %, Betriebskosten 20 %). Im Mittel der Laufzeit wie die Mappe, dazu je Jahr für die Preise.
  // Auslastung meint die geplante Belastung des Geräts (Einsatzstunden ÷ verfügbare Stunden), nicht die technische Verfügbarkeit
  // (Kostensatz aus Kosten ÷ geplanter Belastung: Schönsleben, Integrales Logistikmanagement, 2011, S. 779 und 784).
  function regieDaten(P, ach, alle, id) {
    var x = byId(alle, id); if (!x) return null;
    var AB = P.abruf || {}, k = P.kalender || {}, q = byId(P.positionen, id) || byId(P.capex, id) || {};
    var ausl = num(AB.ffzAuslastung, 0.4), bk = num(AB.ffzBetriebskosten, 0.2), sch = num(AB.ffzSchichten, 1), at = num(k.kundenAT, 250), h = num(k.stundenTag, 8);
    var stunden = at * sch * h * ausl, jahr = {}, kS = 0, aS = 0, G = geraeteStunden(P, ach, alle, id, q);
    ach.jahre.forEach(function (j) {
      var anz = q.block ? num(wieVorjahr(q.menge, j, ach.jahre, 1), 1) : num(q.menge, 1), kj = ach.monate[j] ? x.kosten[j] * 12 / ach.monate[j] : 0;
      var satz = anz && stunden ? kj / anz / stunden : 0;
      jahr[j] = { anzahl: anz, kostenJahr: kj, kosten: satz, vollkosten: satz * (1 + bk) };
      if (G) G.setze(jahr[j], j, x.kosten[j], bk);
      kS += x.kosten[j]; aS += anz;
    });
    var anzM = aS / ach.jahre.length, kStd = anzM && stunden ? kS / (ach.laufzeitMonate / 12) / anzM / stunden : 0;
    if (G && G.summe > 0) return { id: id, name: x.name, x: x, quelle: 'prozesszeitentool', auslastung: null, betriebskosten: G.betrieb ? null : bk, schichten: null, stunden: aS ? G.summe / aS : 0,
      anzahl: anzM, kostenStunde: kS / G.summe, vollkostenStunde: G.betrieb ? (kS + G.betrieb) / G.summe : kS / G.summe * (1 + bk), jahr: jahr };
    return { id: id, name: x.name, x: x, auslastung: ausl, betriebskosten: bk, schichten: sch, stunden: stunden, anzahl: anzM, kostenStunde: kStd, vollkostenStunde: kStd * (1 + bk), jahr: jahr };
  }
  // Einsatzstunden der Geräte aus dem Prozesszeitentool statt pauschaler Auslastung (Nr. 104). Positionen je Einsatzstunde dieses Geräts
  // (Strom, Wartung) ersetzen den pauschalen Zuschlag der Betriebskosten.
  function geraeteStunden(P, ach, alle, id, q) {
    if (!hatWert(q.einsatzstunden)) return null;
    var L = (P.positionen || []).filter(function (p) { return p.bezug === 'nutzung' && p.bezugsgroesse === id; }).map(function (p) { return byId(alle, p.id); }).filter(Boolean);
    function betrieb(j) { return sum(L.map(function (y) { return num(y.kosten[j]); })); }
    function stunden(j) { return num(wieVorjahr(q.einsatzstunden, j, ach.jahre, 0)); }
    return { summe: sum(ach.jahre.map(stunden)), betrieb: sum(ach.jahre.map(betrieb)),
      setze: function (z, j, kosten, bk) { var h = stunden(j); if (!(h > 0)) return; z.kosten = kosten / h; z.vollkosten = L.length ? (kosten + betrieb(j)) / h : z.kosten * (1 + bk); } };
  }
  function regiesaetze(P, ach, alle) {
    var ids = (P.positionen || []).filter(function (q) { return q.block === 'opex' && q.art === 'leasing'; }).map(function (q) { return q.id; });
    (P.preise || []).forEach(function (p) { if (p.geraet && ids.indexOf(p.geraet) < 0) ids.push(p.geraet); });
    return ids.map(function (id) { var r = regieDaten(P, ach, alle, id); if (r) delete r.x; return r; }).filter(Boolean);
  }

  function kostentraeger(P, ctx, ach, alle, pers, cx, bloecke, einmalig, hinweise) {
    var PB = preisbausteine(P, ctx, ach, einmalig), liste = PB.liste, vt = PB.vt, jahre = ach.jahre, plan = {};
    liste.forEach(function (p) { plan[p.id] = p.mengenPlan; });
    var C = cbd(P, ach, alle, vt, liste, plan, plan, true);

    // Kalkulierte Werte je Kostenträger: Selbstkosten fix/variabel, Personalanteil, Kostenarten, verteilter Umsatz
    liste.forEach(function (p) {
      var S = leer();
      jahre.forEach(function (j) {
        var a = C.A[p.id][j];
        A_FELDER.forEach(function (f) { S[f] += a[f]; });
        Object.keys(a.bloecke).forEach(function (b) { S.bloecke[b] = (S.bloecke[b] || 0) + a.bloecke[b]; });
      });
      var menge = sum(jahre.map(function (j) { return p.mengenPlan[j]; }));
      p.menge = menge;
      p.selbstkosten = { gesamt: S.kosten, fix: S.fix, variabel: S.kosten - S.fix, jeEinheit: menge ? S.kosten / menge : null, fixJeEinheit: menge ? S.fix / menge : null, variabelJeEinheit: menge ? (S.kosten - S.fix) / menge : null };
      p.personalanteil = S.kosten ? S.personal / S.kosten : 0; p.festanteil = S.kosten ? S.fest / S.kosten : 0;
      p.kostenarten = S.bloecke;
      p.umsatzIst = S.umsatzIst; p.umsatzKalkuliert = S.umsatzMitV; p.walkawayKalkuliert = S.umsatzOhneV;
      p.preisKalkuliert = menge ? S.umsatzMitV / menge : null;
      p.preisFix = menge ? S.umsatzMitVFix / menge : null; p.preisVariabel = menge ? (S.umsatzMitV - S.umsatzMitVFix) / menge : null;
    });

    // Gemeinkostenzuschlag der Abrufstunden (Nr. 24): Overhead ÷ direkte Personalkosten (eigen und fremd) über die Laufzeit. Der
    // Abrufsatz deckt so Lohn und anteilige Gemeinkosten des Standorts (Vollkosten); abruf.gemeinkosten übersteuert je Angebot, ein
    // kleinerer Satz braucht eine Begründung. Excel-Modus ohne (V6.1 kennt keine Abrufpositionen)
    var gkOh = 0, gkBasis = 0, AB = P.abruf || {};
    alle.forEach(function (x) {
      var s = sum(jahre.map(function (j) { return x.kosten[j]; }));
      if (x.typ === 'overhead') gkOh += s; else if (x.typ === 'personal' || x.typ === 'fremdpersonal') gkBasis += s;
    });
    var gkKalk = gkBasis ? gkOh / gkBasis : 0, gkSatz = ctx.excel ? 0 : (typeof AB.gemeinkosten === 'number' ? AB.gemeinkosten : gkKalk);

    // Preise je Jahr nach Preisregel, Angebot (mit Verhandlung) und Walkaway (ohne)
    liste.forEach(function (p) {
      // Abruf über den Stundensatz: reine Personalkosten, der Index folgt dem Lohn
      if (p.quelle === 'stundensatz') { p.personalanteil = 1; p.festanteil = 0; }
      if (p.quelle === 'regiesatz') { p.personalanteil = 0; p.festanteil = 0; }
      var I = p.preisregel === 'gleitklausel' || p.preisregel === 'kunde' ? preisIndex(P, ach, p.preisregel, p.personalanteil, p.festanteil) : null, U = {}, W = {};
      p.index = I;
      if (p.quelle === 'kalkulation') {
        jahre.forEach(function (j) { U[j] = C.A[p.id][j].umsatzMitV; W[j] = C.A[p.id][j].umsatzOhneV; });
        p.roh = preisReihe(p.preisregel, U, p.mengenPlan, jahre, I); p.rohW = preisReihe(p.preisregel, W, p.mengenPlan, jahre, I);
      } else if (p.quelle === 'stundensatz') {
        // Abruf (Nr. 8, Nr. 24): Stundensatz der Funktion je geleisteter Stunde mit dem Gemeinkostenzuschlag, darauf die vollen
        // Zuschläge des Personals
        var f = byId(pers, p.funktion), w = {}, sw = sum(jahre.map(function (j) { return p.mengenPlan[j]; }));
        p.gemeinkosten = gkSatz;
        jahre.forEach(function (j) { w[j] = sw ? p.mengenPlan[j] : ach.monate[j]; var z = zuschlag(f ? f.stundensatz[j] * (1 + gkSatz) : 0, f ? saetzeX(P, f, j) : saetze(P, 'personal', j)); U[j] = z.umsatzMitV * w[j]; W[j] = z.umsatzOhneV * w[j]; });
        p.roh = preisReihe(p.preisregel, U, w, jahre, I); p.rohW = preisReihe(p.preisregel, W, w, jahre, I);
      } else if (p.quelle === 'regiesatz') {
        // Regiestunde eines Geräts (FFZ-Regiestundensatz wie OPEX Spalten AI/AJ der V6.1): Vollkosten je Einsatzstunde, darauf die
        // Zuschläge im Hundert des Geräts
        var rg = regieDaten(P, ach, alle, p.geraet), w2 = {}, sw2 = sum(jahre.map(function (j) { return p.mengenPlan[j]; }));
        p.regiesatz = rg;
        jahre.forEach(function (j) { w2[j] = sw2 ? p.mengenPlan[j] : ach.monate[j]; var z = zuschlag(rg ? rg.jahr[j].vollkosten : 0, rg ? saetzeX(P, rg.x, j) : saetze(P, 'opex', j)); U[j] = z.umsatzMitV * w2[j]; W[j] = z.umsatzOhneV * w2[j]; });
        p.roh = preisReihe(p.preisregel, U, w2, jahre, I); p.rohW = preisReihe(p.preisregel, W, w2, jahre, I);
      } else if (p.quelle === 'hand') {
        p.roh = {}; jahre.forEach(function (j) { var h = wertJahr(ctx, p.preisVonHand, j, null); p.roh[j] = typeof h === 'number' ? h : null; });
        p.rohW = p.roh;
      } else if (p.quelle === 'staffel') {
        // Durchschnittspreis des Jahres aus der Staffel; Preis × Menge ergibt genau die Rechnung an den Kunden
        p.staffelJe = staffelUmsatz(P, p, p.mengenPlan, I, ach); p.roh = {};
        jahre.forEach(function (j) { p.roh[j] = p.mengenPlan[j] ? p.staffelJe.je[j].umsatz / p.mengenPlan[j] : null; });
        p.rohW = p.roh;
      }
    });
    for (var runde = 0; runde <= liste.length; runde++) {
      var offen = 0;
      liste.forEach(function (p) {
        if (p.quelle !== 'bezug' || p.roh) return;
        var b = PB.ids[p.bezug.id];
        if (!b || !b.roh) { offen++; return; }
        p.roh = {}; p.rohW = {};
        jahre.forEach(function (j) {
          p.roh[j] = b.roh[j] === null ? null : b.roh[j] * (1 + num(p.bezug.prozent)) + num(p.bezug.aufschlag);
          p.rohW[j] = b.rohW[j] === null ? null : b.rohW[j] * (1 + num(p.bezug.prozent)) + num(p.bezug.aufschlag);
        });
      });
      if (!offen) break;
    }
    liste.forEach(function (p) {
      if (!p.roh) { hinweise.push((p.name || p.id) + ': Bezug lässt sich nicht auflösen (Kreis)'); p.roh = {}; p.rohW = {}; jahre.forEach(function (j) { p.roh[j] = null; p.rohW[j] = null; }); }
      p.preise = {}; p.preiseWalkaway = {}; p.umsatz = 0; p.umsatzWalkaway = 0; p.umsatzRoh = 0; p.stellen = stellen(P, ctx, p);
      var fest = p.quelle === 'hand' || p.quelle === 'staffel', rundung = ctx.excel ? null : p.rundung;
      jahre.forEach(function (j) {
        var r = p.roh[j], w = p.rohW[j];
        p.preise[j] = r === null || r === undefined ? null : (fest ? r : rundePreis(r, p.stellen, rundung));
        p.preiseWalkaway[j] = w === null || w === undefined ? null : (fest ? w : rundePreis(w, p.stellen, rundung));
        p.umsatz += num(p.preise[j]) * p.mengenPlan[j]; p.umsatzWalkaway += num(p.preiseWalkaway[j]) * p.mengenPlan[j]; p.umsatzRoh += num(r) * p.mengenPlan[j];
      });
      p.preis = erster(p.preise); p.preisWalkaway = erster(p.preiseWalkaway);
    });

    // Bandpreise (Nr. 4): je Band neu rechnen; maßgeblich ist der höchste Stückpreis im Band, damit kein Bandpreis unter den Selbstkosten liegt
    // Stückkosten mit Stufen sind direkt hinter einer Sprungstelle am höchsten. Neben fünf festen Punkten rechnet der Standard daher
    // jede Mengenstelle im Band, an der eine Position mit Treiber auf diesen Preisbaustein eine Stufe wechselt (Block 5b, R11):
    // Ressource r0 × d1 ÷ d0 = k × Stufe, d1 = d0 + Gewicht × Planmenge × (f − 1). Höchstens 60 Stellen, gleichmäßig ausgewählt.
    function sprungstellen(p, von, bis) {
      var f = [];
      alle.forEach(function (x) {
        var v = vt[x.id]; if (!v || !v.treiber || v.treiber[p.id] === undefined || !x.ressource) return;
        var st = v.stufe !== undefined && v.stufe !== null ? num(v.stufe) : (x.typ === 'position' || x.typ === 'fremdpersonal' ? 0 : 1);
        if (!(st > 0)) return;
        jahre.forEach(function (j) {
          var d0 = 0, r0 = num(x.ressource[j]), wm = num(v.treiber[p.id]) * num(p.mengenPlan[j]);
          Object.keys(v.treiber).forEach(function (id) { d0 += num(v.treiber[id]) * num((plan[id] || {})[j]); });
          if (!(d0 > 0 && r0 > 0 && wm > 0)) return;
          var rVon = r0 * (d0 + wm * (von - 1)) / d0, rBis = r0 * (d0 + wm * (bis - 1)) / d0;
          for (var k = Math.floor(rVon / st) ; k * st <= rBis && f.length < 5000; k++) {
            var fs = 1 + (k * st * d0 / r0 - d0) / wm, fn = fs * (1 + 1e-7) + 1e-9;
            if (fn > von && fn <= bis) f.push(fn);
          }
        });
      });
      f.sort(function (a, b) { return a - b; });
      if (f.length <= 60) return f;
      var aus = []; for (var i = 0; i < 60; i++) aus.push(f[Math.round(i * (f.length - 1) / 59)]);
      return aus;
    }
    liste.forEach(function (p) {
      if (!Array.isArray(p.baender) || !p.baender.length) return;
      if (p.quelle !== 'kalkulation') { hinweise.push((p.name || p.id) + ': Bandpreise nur für kalkulierte Preise'); return; }
      var mitTreiber = alle.some(function (x) { var v = vt[x.id]; return v && v.treiber && v.treiber[p.id] !== undefined; });
      var mitFix = alle.some(function (x) { var v = vt[x.id], k = C.K[x.id]; return v && !v.treiber && typeof v.fix === 'number' && v.fix < 1 && ((v.anteile && v.anteile[p.id] !== undefined) || (k && jahre.some(function (j) { return k[j][p.id] > 0; }))); });
      if (!mitTreiber) hinweise.push((p.name || p.id) + (mitFix ? ': Bandpreise ohne Treiber – der variable Teil folgt dem gesetzten Fixanteil linear'
        : ': Bandpreise ohne Treiber – alle zugeordneten Kosten gelten als fix'));
      p.baenderPreise = p.baender.map(function (b) {
        var von = Math.max(b.von, 0.01), bis = Math.max(b.bis, von), best = null;
        var punkte = [0, 0.25, 0.5, 0.75, 1].map(function (t) { return von + (bis - von) * t; });
        if (!ctx.excel) punkte = punkte.concat(sprungstellen(p, von, bis));
        punkte.forEach(function (f) {
          var scen = {}, mm = {}, U = 0, W = 0, Kb = 0, M = 0;
          liste.forEach(function (q) { scen[q.id] = q.mengenPlan; });
          jahre.forEach(function (j) { mm[j] = p.mengenPlan[j] * f; });
          scen[p.id] = mm;
          var Cb = cbd(P, ach, alle, vt, liste, plan, scen);
          jahre.forEach(function (j) { var a = Cb.A[p.id][j]; U += a.umsatzMitV; W += a.umsatzOhneV; Kb += a.kosten; M += mm[j]; });
          if (M && (!best || U / M > best.preisRoh)) best = { faktor: f, preisRoh: U / M, walkawayRoh: W / M, selbstkostenJeEinheit: Kb / M };
        });
        return { von: b.von, bis: b.bis, preis: best ? rundeStellen(best.preisRoh, p.stellen) : null, preisWalkaway: best ? rundeStellen(best.walkawayRoh, p.stellen) : null,
          selbstkostenJeEinheit: best ? best.selbstkostenJeEinheit : null, massgeblichBei: best ? best.faktor : null };
      });
    });

    // Selbstkosten je Einheit bei Mindestmenge (Risikosicht, Nr. 1)
    if (liste.some(function (p) { return p.mindestmengen !== undefined && p.mindestmengen !== null; })) {
      var scenM = {};
      liste.forEach(function (p) {
        if (p.mindestmengen === undefined || p.mindestmengen === null) { scenM[p.id] = p.mengenPlan; return; }
        scenM[p.id] = {}; jahre.forEach(function (j) { scenM[p.id][j] = num(wertJahr(ctx, p.mindestmengen, j, 0)); });
      });
      var Cm = cbd(P, ach, alle, vt, liste, plan, scenM);
      liste.forEach(function (p) {
        if (p.mindestmengen === undefined || p.mindestmengen === null) return;
        var K = 0, M = 0; jahre.forEach(function (j) { K += Cm.A[p.id][j].kosten; M += scenM[p.id][j]; });
        p.selbstkosten.jeEinheitMindestmenge = M ? K / M : null;
      });
    }

    // Laufzeitumsatz (Abschnitt 5.3): aktive Planpositionen, gerundete Preise × Abrechnungsmenge
    var lzu = { angebot: 0, walkaway: 0, jeJahr: {}, walkawayJeJahr: {}, jeLos: {}, getrennt: [] };
    jahre.forEach(function (j) { lzu.jeJahr[j] = 0; lzu.walkawayJeJahr[j] = 0; });
    liste.forEach(function (p) {
      if (!p.imLaufzeitumsatz) { lzu.getrennt.push({ id: p.id, name: p.name, grund: p.getrennt, preis: p.preis, umsatz: p.umsatz }); return; }
      lzu.angebot += p.umsatz; lzu.walkaway += p.umsatzWalkaway;
      jahre.forEach(function (j) { lzu.jeJahr[j] += num(p.preise[j]) * p.mengenPlan[j]; lzu.walkawayJeJahr[j] += num(p.preiseWalkaway[j]) * p.mengenPlan[j]; });
      if (p.los) lzu.jeLos[p.los] = (lzu.jeLos[p.los] || 0) + p.umsatz;
    });

    // Überleitung vom kalkulierten Umsatz (alle Kosten mit Zuschlägen, Angebot) zum Laufzeitumsatz, mit Ampel (Abschnitt 5.4)
    var zeilen = [], kalk = 0, zinsenJ = {};
    function zeile(text, betrag, ampel, art, begruendung, id) { if (Math.abs(betrag) >= 0.005) zeilen.push({ text: text, betrag: betrag, ebita: betrag, ampel: ampel, art: art, begruendung: begruendung || '', id: id }); }
    BLOECKE.forEach(function (b) { jahre.forEach(function (j) { kalk += bloecke[b][j].umsatzMitV; }); });
    jahre.forEach(function (j) { zinsenJ[j] = ctx.excel ? sum(cx.map(function (c) { return c.zinsen[j]; })) : 0; });
    if (ctx.excel) {
      var zinsU = sum(jahre.map(function (j) { return zuschlag(zinsenJ[j], saetze(P, 'capex', j)).umsatzMitV; }));
      kalk += zinsU;
      zeile('Kalkulatorische Zinsen nicht in den Preisen (V6.1, Befund B1)', -zinsU, 'rot', 'zinsen');
    }
    C.rest.forEach(function (r) {
      var V = ctx.excel ? null : einmaligVon(P, r.id);
      if (V && V.verrechnung === 'keine') zeile(r.name + ' bewusst nicht verrechnet', -r.umsatzMitV, V.begruendung ? 'gelb' : 'rot', 'nicht-verrechnet', V.begruendung, r.id);
      else zeile(r.name + (r.zugeordnet ? ': ' + pct(r.anteil) + ' keinem Preisbaustein zugeordnet' : ' ist keinem Preisbaustein zugeordnet'), -r.umsatzMitV, 'rot', 'nicht-verteilt', '', r.id);
    });
    var GETRENNT = { abruf: ['Kosten auf eine Abrufposition verteilt; Abruf wird über den Stundensatz abgerechnet', 'rot'], unverbindlich: ['unverbindliche Menge, nicht im Laufzeitumsatz', 'gelb'],
      alternative: ['Kosten auf eine nicht aktive Alternative verteilt', 'rot'], option: ['Option, nicht im Laufzeitumsatz', 'gelb'] };
    var rundung = 0;
    liste.forEach(function (p) {
      var U = p.umsatzKalkuliert;
      if (!p.imLaufzeitumsatz) { zeile(p.name + ': ' + GETRENNT[p.getrennt][0], -U, GETRENNT[p.getrennt][1], 'getrennt'); return; }
      if (p.quelle === 'hand') zeile(p.name + ': Preis von Hand', p.umsatz - U, p.begruendung ? 'gelb' : 'rot', 'hand', p.begruendung);
      else if (p.quelle === 'staffel') zeile(p.name + ': Staffelpreis', p.umsatz - U, p.begruendung ? 'gelb' : 'rot', 'staffel', p.begruendung);
      else if (p.quelle === 'bezug') zeile(p.name + ': Preis aus Bezug auf ' + (PB.ids[p.bezug.id].name || p.bezug.id), p.umsatz - U, 'gelb', 'bezug', 'automatisch');
      else { zeile(p.name + ': kalkulierter Umsatz ohne Abrechnungsmenge', p.umsatzRoh - U, 'rot', 'menge'); rundung += p.umsatz - p.umsatzRoh; }
    });
    zeile('Rundung der Preise', rundung, 'gruen', 'rundung');
    // Abrufstunden unter Vollkosten (Nr. 24): kein Betrag im Laufzeitumsatz, aber eine Ampel für die Freigabe
    if (!ctx.excel && typeof AB.gemeinkosten === 'number' && AB.gemeinkosten < gkKalk - 1e-9 && liste.some(function (p) { return p.quelle === 'stundensatz'; }))
      zeilen.push({ text: 'Abrufstunden mit Gemeinkostenzuschlag ' + pct(AB.gemeinkosten) + ' statt ' + pct(gkKalk) + ' (unter Vollkosten)', betrag: 0, ebita: 0,
        ampel: AB.begruendung ? 'gelb' : 'rot', art: 'abruf', begruendung: AB.begruendung || '' });
    zeilen.push.apply(zeilen, lohnZeilen(P, jahre, ctx));
    zeile('Nicht erklärte Abweichung', lzu.angebot - kalk - sum(zeilen.map(function (z) { return z.betrag; })), 'rot', 'offen');

    umlageSaetze(P, liste, C, jahre);
    var E = ergebnisRechnung({ jahre: jahre, bloecke: bloecke, liste: liste, lzu: lzu, zinsenJ: zinsenJ, zinsKalk: kalkZinsen(alle, jahre, ctx), excel: ctx.excel, optionen: ctx.excel ? null : optionsKosten(liste, C, jahre) });
    if (E.optionen) optionsErgebnis(E.optionen, { alle: alle, vt: vt, liste: liste, plan: plan, K: C.K, jahre: jahre }, hinweise);
    var freigabe = freigabeStufe(P, zeilen, E, ctx.excel);

    // Hinweise zur Kostenträgerrechnung
    if (!ctx.excel) {
      var gesetzt = alle.filter(function (x) { var v = vt[x.id]; return v && !v.treiber && typeof v.fix === 'number' && v.fix > 0 && v.fix < 1; });
      if (gesetzt.length) hinweise.push('Fixanteil von Hand gesetzt statt aus Treibern abgeleitet: ' + gesetzt.map(function (x) { return x.name + ' ' + pct(vt[x.id].fix); }).join(', '));
      einmalig.forEach(function (x) {
        var a = einmaligVon(P, x.id).verrechnung;
        if (a === 'umlage' || (a === 'kombination' && !/-einmal$/.test(x.id))) hinweise.push(x.name.replace(/ \(Umlage\)$/, '') + (a === 'kombination' ? ' zu ' + pct(x.anteil) : '') + ' in die laufenden Preise umgelegt: bei vorzeitiger Kündigung fehlt der noch nicht verdiente Rest');
      });
    }

    var aus = liste.map(function (p) {
      return { id: p.id, name: p.name, art: p.art, einheit: p.einheit || '', status: p.status, aktiv: p.aktiv, option: !!p.option, gruppe: p.gruppe || null, los: p.los || null, auto: !!p.auto,
        quelle: p.quelle, preisregel: p.preisregel, stellen: p.stellen, umlageSatz: p.umlageSatz, gemeinkosten: p.quelle === 'stundensatz' ? p.gemeinkosten : null, imLaufzeitumsatz: p.imLaufzeitumsatz, getrennt: p.getrennt, mengen: p.mengenPlan, menge: p.menge,
        selbstkosten: p.selbstkosten, personalanteil: p.personalanteil, festanteil: p.festanteil, index: p.index || null, kostenarten: p.kostenarten,
        umsatzIst: p.umsatzIst, umsatzKalkuliert: p.umsatzKalkuliert, walkawayKalkuliert: p.walkawayKalkuliert, preisKalkuliert: p.preisKalkuliert, preisFix: p.preisFix, preisVariabel: p.preisVariabel,
        preis: p.preis, preisWalkaway: p.preisWalkaway, preise: p.preise, preiseRoh: p.roh, preiseWalkaway: p.preiseWalkaway, umsatz: p.umsatz, umsatzWalkaway: p.umsatzWalkaway,
        begruendung: p.begruendung || '', baender: p.baenderPreise || null, staffel: p.quelle === 'staffel' ? Object.assign({ je: p.staffelJe.je }, p.staffel) : null, saison: p.saison || null,
        mindestmengen: p.mindestmengen === undefined || p.mindestmengen === null ? null
          : jahre.reduce(function (o, j) { o[j] = num(wertJahr(ctx, p.mindestmengen, j, 0)); return o; }, {}) };
    });
    // Geschlüsselte Verteilungen: aufgelöste Anteile über die Laufzeit, nach den Kosten der Jahre gewichtet
    var schl = {};
    alle.forEach(function (x) {
      var k = C.K[x.id]; if (!k) return;
      var o = {}, ges = 0;
      jahre.forEach(function (j) { var w = x.kosten[j] || 0; ges += w; Object.keys(k[j]).forEach(function (pb) { o[pb] = (o[pb] || 0) + w * k[j][pb]; }); });
      if (!(ges > 0)) { o = {}; ges = jahre.length; jahre.forEach(function (j) { Object.keys(k[j]).forEach(function (pb) { o[pb] = (o[pb] || 0) + k[j][pb]; }); }); }
      Object.keys(o).forEach(function (pb) { o[pb] /= ges; });
      var v = vt[x.id], summe = Object.keys(o).reduce(function (t, pb) { return t + o[pb]; }, 0);
      schl[x.id] = { schluessel: v.schluessel || null, wie: v.wie || null, anteile: o, summe: summe };
      if (summe < 1 - 1e-6) hinweise.push('Verteilung ' + x.name + ': ' + (v.schluessel ? 'Schlüssel ' + ({ personal: 'Personalkosten', kosten: 'Einzelkosten' }[v.schluessel]) + ' ohne Basis' : 'die Position, nach der sie sich richtet, ist nicht verteilt') + ' – die Kosten stecken in keinem Preis');
    });
    return { liste: aus, laufzeitumsatz: lzu, schluessel: schl,
      ueberleitung: Object.assign({ kalkuliert: kalk, zeilen: zeilen, laufzeitumsatz: lzu.angebot, abrufGemeinkosten: { kalkuliert: gkKalk, satz: gkSatz, begruendung: AB.begruendung || '' }, freigabe: freigabe }, E),
      cbd: cbdTabelle(P, ach, alle, liste, C, hinweise),
      szenario: ctx.mengen ? szenario(P, ach, alle, vt, liste, plan, ctx.mengen, ctx) : null };
  }

  // Optionen (Nr. 92): Preisbausteine, die der Kunde gesondert abrufen kann. Ihre zugeordneten Kosten zählen so wenig zum Angebot wie ihr
  // Umsatz; beides steht getrennt daneben. kosten einschließlich kalkulatorischer Zinsen, null ohne Option
  function optionsKosten(liste, C, jahre) {
    var L = liste.filter(function (p) { return p.option && !p.imLaufzeitumsatz; }); if (!L.length) return null;
    var je = {};
    jahre.forEach(function (j) {
      var o = je[j] = { kosten: 0, zinsen: 0, risiko: 0, bloecke: {} };
      L.forEach(function (p) {
        var a = C.A[p.id][j]; o.kosten += a.kosten; o.zinsen += a.zinsen; o.risiko += a.risiko;
        Object.keys(a.bloecke).forEach(function (b) { o.bloecke[b] = num(o.bloecke[b]) + a.bloecke[b]; });
      });
    });
    return { jeJahr: je, posten: L.map(function (p) {
      var k = 0, u = 0; jahre.forEach(function (j) { var a = C.A[p.id][j]; k += a.kosten - a.zinsen; u += num(p.preise[j]) * p.mengenPlan[j] * UMLAGEN.reduce(function (s, f) { return s + p.umlageSatz[j][f]; }, 0); });
      var e = p.umsatz - k - u;
      return { id: p.id, name: p.name, umsatz: p.umsatz, selbstkosten: k, umlagen: u, ebita: e, marge: p.umsatz ? e / p.umsatz : null };
    }) };
  }
  function optionsBlock(R, j, b) { var O = R.ueberleitung.optionen; return O ? num(O.jeJahr[j].bloecke[b]) : 0; }
  // Summen der Optionen und der Teil ihrer Kosten, der auch ohne Abruf anfällt (Personal in ganzen Stufen, fixe Teile geteilter
  // Positionen). Positionen allein für Optionen entfallen dann ganz.
  function optionsErgebnis(O, q, hinweise) {
    ['umsatz', 'selbstkosten', 'umlagen', 'ebita'].forEach(function (f) { O[f] = sum(O.posten.map(function (p) { return p[f]; })); });
    O.marge = O.umsatz ? O.ebita / O.umsatz : null; O.bleibt = 0;
    var ist = {}, ohne = {};
    O.posten.forEach(function (p) { ist[p.id] = 1; });
    q.liste.forEach(function (p) { ohne[p.id] = ist[p.id] ? {} : p.mengenPlan; });
    q.alle.forEach(function (x) {
      var v = q.vt[x.id]; if (!v) return;
      q.jahre.forEach(function (j) {
        var ve = q.K[x.id] ? { fix: v.fix, anteile: q.K[x.id][j] } : v, a = anteileJahr(ve, q.plan, j), t = 0, andere = 0;
        Object.keys(a).forEach(function (id) { if (ist[id]) t += a[id]; else andere += a[id]; });
        if (t > 0 && andere > 1e-9) O.bleibt += Math.max(0, x.kosten[j] * (t - 1 + kostenFaktor(x, ve, q.plan, ohne, j)));
      });
    });
    if (O.bleibt > 0.5) hinweise.push('Optionen: ' + euro(O.bleibt).slice(1) + ' der zugeordneten Kosten fallen auch ohne Abruf an und stehen nicht im EBITA des Angebots');
  }

  // Umlagesätze HV, BU, NL je Preisbaustein und Jahr vom Umsatz (Nr. 25, K11): Mischsatz der zugeordneten Kosten; ohne zugeordnete
  // Kosten im Jahr der Satz der Laufzeit, ganz ohne Kosten (z. B. Preis von Hand) der Standardsatz der Gesellschaft
  function umlageSaetze(P, liste, C, jahre) {
    function aus(a) { return a.basis > 0 ? { hv: a.hv / a.basis, bu: a.bu / a.basis, nl: a.nl / a.basis } : null; }
    liste.forEach(function (p) {
      var g = { basis: 0, hv: 0, bu: 0, nl: 0 }, je = {}; p.umlageSatz = {};
      jahre.forEach(function (j) {
        var a = C.A[p.id][j]; je[j] = aus({ basis: a.umsatzOhneV, hv: a.hv, bu: a.bu, nl: a.nl });
        g.basis += a.umsatzOhneV; UMLAGEN.forEach(function (f) { g[f] += a[f]; });
      });
      var lz = aus(g);
      jahre.forEach(function (j) { var st = saetze(P, 'standard', j); p.umlageSatz[j] = je[j] || lz || { hv: st.hv, bu: st.bu, nl: st.nl }; });
    });
  }
  // Umlagen eines Jahres auf den tatsächlich angebotenen Umsatz; preise = 'preise' oder 'preiseWalkaway'
  function umlagenImJahr(liste, preise, j) {
    var u = { hv: 0, bu: 0, nl: 0, summe: 0 };
    liste.forEach(function (p) {
      if (!p.imLaufzeitumsatz) return;
      var ums = num(p[preise][j]) * p.mengenPlan[j];
      UMLAGEN.forEach(function (f) { var b = ums * p.umlageSatz[j][f]; u[f] += b; u.summe += b; });
    });
    return u;
  }
  // Eine Zeile der Ergebnisrechnung: EBITA = Umsatz − Selbstkosten ohne kalkulatorische Zinsen − Umlagen; Gross Profit = EBITA + HV + BU.
  // Der Risikozuschlag ist Preisbestandteil und kein Aufwand (Nr. 6); der Excel-Modus zieht ihn wie die Mappe ab
  function ergebnisZeile(umsatz, kosten, u, risikoAbzug) {
    var e = umsatz - kosten - u.summe - risikoAbzug, gp = e + u.hv + u.bu;
    return { umsatz: umsatz, selbstkosten: kosten, umlagen: u.summe, hv: u.hv, bu: u.bu, nl: u.nl, ebita: e, marge: umsatz ? e / umsatz : null, grossProfit: gp, gpMarge: umsatz ? gp / umsatz : null };
  }
  // EBITA und Gross Profit je Jahr und über die Laufzeit aus Preis × Menge. Umlagen im Standard vom angebotenen Umsatz, im
  // Excel-Modus wie die Mappe vom kalkulierten. Zinsen auf Investitionen stecken in den Preisen (Nr. 2), sind aber kein Aufwand (Nr. 25).
  function ergebnisRechnung(o) {
    var margeJahr = {}, k = 0, r = 0, z = 0, sA = { hv: 0, bu: 0, nl: 0, summe: 0 }, sW = { hv: 0, bu: 0, nl: 0, summe: 0 };
    function plus(s, u) { Object.keys(s).forEach(function (f) { s[f] += u[f]; }); }
    function ausBloecken(j) {
      var u = { hv: 0, bu: 0, nl: 0, summe: 0 };
      BLOECKE.forEach(function (b) { var B = o.bloecke[b][j]; u.hv += B.hv; u.bu += B.bu; u.nl += B.nl; u.summe += B.umlagen; });
      return u;
    }
    o.jahre.forEach(function (j) {
      var kj = o.zinsenJ[j] - o.zinsKalk[j], rj = 0;
      BLOECKE.forEach(function (b) { kj += o.bloecke[b][j].kosten; rj += o.bloecke[b][j].risiko; });
      var zj = o.zinsKalk[j], op = o.optionen && o.optionen.jeJahr[j];
      if (op) { kj -= op.kosten - op.zinsen; rj -= op.risiko; zj -= op.zinsen; }
      var u = o.excel ? ausBloecken(j) : umlagenImJahr(o.liste, 'preise', j), w = o.excel ? u : umlagenImJahr(o.liste, 'preiseWalkaway', j);
      margeJahr[j] = Object.assign(ergebnisZeile(o.lzu.jeJahr[j], kj, u, o.excel ? rj : 0), { zinsen: zj, risiko: rj });
      k += kj; r += rj; z += zj; plus(sA, u); plus(sW, w);
    });
    var A = ergebnisZeile(o.lzu.angebot, k, sA, o.excel ? r : 0), W = ergebnisZeile(o.lzu.walkaway, k, sW, o.excel ? r : 0);
    delete A.umsatz;
    return Object.assign(A, { zinsen: z, risiko: r, risikoQuote: o.lzu.angebot ? r / o.lzu.angebot : 0, ebitaWalkaway: W.ebita, margeWalkaway: W.marge,
      grossProfitWalkaway: W.grossProfit, gpMargeWalkaway: W.gpMarge, umlagenWalkaway: W.umlagen, margeJahr: margeJahr, optionen: o.optionen || null });
  }
  // Zielmarge zum Vergleich mit dem EBITA: Die Zielmarge der Gesellschaft gilt nach Risikozuschlag; das EBITA enthält ihn nicht mehr
  // als Abzug, daher kommt der Risikoanteil am Umsatz dazu (Nr. 6). Excel-Modus: unverändert
  function zielWirksam(P, E, excel) { return typeof P.zielmarge === 'number' ? P.zielmarge + (excel ? 0 : E.risikoQuote) : null; }
  // Freigabe (Nr. 11): rot sperrt; Walkaway unter der Mindest-GP-Marge gibt die Geschäftsführung frei; Preise unter der Kalkulation gibt
  // die Vertriebsleitung frei, solange die Zielmarge gehalten wird
  // Gerundete Stückpreise treffen die Zielmarge selten genau: Bis 0,05 Prozentpunkte darunter gilt sie als gehalten (Nr. 96)
  var ZIEL_TOLERANZ = 0.0005;
  function haeltZiel(marge, ziel, excel) { return typeof marge === 'number' && typeof ziel === 'number' && marge >= ziel - (excel ? 1e-12 : ZIEL_TOLERANZ); }
  // Rundung kostet Umsatz und die Zielmarge ist verfehlt (Nr. 118): bei sehr kleinen Stückpreisen kann ein ganzer Preis auf 0 fallen
  function rundungsVerlust(zeilen, E, ziel, excel) {
    var v = zeilen.reduce(function (a, z) { return a + (z.art === 'rundung' ? z.betrag : 0); }, 0);
    // ohne Zielmarge zählt, ob das Angebot die Selbstkosten deckt
    return !excel && -v > ZIEL_TOLERANZ * Math.abs(E.selbstkosten) && !haeltZiel(E.marge, ziel === null ? 0 : ziel, excel) ? -v : 0;
  }
  function rundungsGrund(verlust, E, ziel) {
    return 'Gerundete Preise liegen ' + euro(verlust).slice(1) + ' unter der Kalkulation; ' + (ziel === null ? 'EBITA-Marge negativ' : 'Ziel-EBITA-Marge ' + pct(ziel) + ' unterschritten') +
      ' (' + (E.marge === null ? '–' : pct(E.marge)) + '); Mengen und Nachkommastellen prüfen';
  }
  function freigabeStufe(P, zeilen, E, excel) {
    var rot = zeilen.filter(function (z) { return z.ampel === 'rot'; }), unter = zeilen.some(function (z) { return (z.art === 'hand' || z.art === 'staffel') && z.betrag < 0; });
    var ziel = E.zielWirksam = zielWirksam(P, E, excel), gpMin = P.gpMindest, gp = E.gpMargeWalkaway;
    E.gpUnterschritten = !excel && typeof gpMin === 'number' && gp !== null && gp < gpMin - 1e-9;
    if (rot.length) return { stufe: 'gesperrt', grund: sperrGrund(rot) };
    if (E.gpUnterschritten) return { stufe: 'geschaeftsfuehrung', grund: 'Walkaway mit ' + pct(gp) + ' GP-Marge unter dem Mindestwert ' + pct(gpMin) };
    var verlust = unter ? 0 : rundungsVerlust(zeilen, E, ziel, excel);
    if (verlust) return { stufe: 'geschaeftsfuehrung', grund: rundungsGrund(verlust, E, ziel) };
    if (!unter) return { stufe: 'regulaer', grund: 'keine Preise unter der Kalkulation' };
    if (ziel === null) return { stufe: 'geschaeftsfuehrung', grund: 'Preise unter der Kalkulation; die Ziel-EBITA-Marge der Gesellschaft fehlt' };
    var haelt = haeltZiel(E.marge, ziel, excel);
    return { stufe: haelt ? 'vertriebsleitung' : 'geschaeftsfuehrung', grund: 'Preise unter der Kalkulation; Ziel-EBITA-Marge ' + pct(ziel) + (haelt ? ' gehalten (' : ' unterschritten (') + (E.marge === null ? '–' : pct(E.marge)) + ')' };
  }

  // Kalkulatorische Zinsen in den Selbstkosten je Jahr (Investitionen); im Excel-Modus stehen
  // sie nicht in den Kosten der Positionen
  function kalkZinsen(alle, jahre, ctx) {
    var z = {}; jahre.forEach(function (j) { z[j] = 0; if (!ctx.excel) alle.forEach(function (x) { if (x.zinsen) z[j] += num(x.zinsen[j]); }); });
    return z;
  }

  function euro(v) {
    var s = Math.round(Math.abs(v)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (v < 0 ? '−' : '+') + s + ' €';
  }

  // CBD-Tabelle (Abschnitt 5.6, Nr. 10): je Kostenträger × Kostenposition × Jahr Selbstkosten, Zuschläge, kalkulierter Anteil und der
  // Anteil am Umsatz aus Preis × Abrechnungsmenge (im Jahr nach dem kalkulierten Anteil aufgeteilt), dazu Ressource, Kategorie des
  // Kunden und ausgewiesene Kosten (Open Book). Regel 'selbstkosten': ausgewiesen werden die Selbstkosten. Regel 'kundensaetze':
  // ausgewiesen = Umsatzanteil / (1 + Satz des Kunden für die Kategorie), wie in P2. Die Differenz zu den Selbstkosten bleibt intern
  // und braucht eine Begründung. Der Abgleich je Kategorie prüft, ob alle Kosten der Kostenrechnung in der Tabelle stehen.
  function cbdTabelle(P, ach, alle, liste, C, hinweise) {
    var KF = P.kundenformat || {}, kat = KF.kategorien || {}, regel = KF.ausweis || 'selbstkosten', ks = KF.saetze || {}, beg = KF.begruendungen || {};
    var pos = {}, zeilen = [], kategorien = {}, abg = {}, ohne = KF.ohneZuordnung || 'Ohne Kostenzuordnung';
    alle.forEach(function (x) { pos[x.id] = x; });
    function kategorieVon(x) { return kat[x.id] || kat[x.typ] || kat[x.block] || KOSTENARTEN[x.block] || x.block; }
    function satzVon(k) { return typeof ks[k] === 'number' ? ks[k] : num(ks.standard); }
    function zeile(p, j, menge, x, d, k, u) {
      var ausK = regel === 'kundensaetze' ? u / (1 + satzVon(k)) : d.kosten;
      var z = { kostentraeger: p.id, name: p.name, los: p.los || null, jahr: j, imLaufzeitumsatz: p.imLaufzeitumsatz, kategorie: k,
        kostenart: x ? x.block : null, kostenartName: x ? KOSTENARTEN[x.block] || x.block : '', position: x ? x.id : null, positionName: x ? x.name : '',
        menge: menge, selbstkosten: d.kosten, fix: d.fix, gewinn: d.gewinn, risiko: d.risiko, hv: d.hv, bu: d.bu, nl: d.nl, verhandlung: d.verhandlung,
        kalkuliert: d.umsatzMitV, walkaway: d.umsatzOhneV, umsatz: u, preisanteil: menge ? u / menge : null,
        ressource: d.ressource, ressourceEinheit: x ? EINHEIT_RESSOURCE[x.typ] || '' : '', ausgewiesen: { kosten: ausK, zuschlag: u - ausK }, differenz: ausK - d.kosten };
      zeilen.push(z);
      if (!p.imLaufzeitumsatz) return;
      var s = kategorien[k] = kategorien[k] || { kategorie: k, selbstkosten: 0, ausgewiesen: 0, umsatz: 0, differenz: 0, begruendung: beg[k] || '' };
      s.selbstkosten += z.selbstkosten; s.ausgewiesen += ausK; s.umsatz += u; s.differenz += z.differenz;
    }
    var nullZeile = {}; D_FELDER.forEach(function (f) { nullZeile[f] = 0; });
    liste.forEach(function (p) {
      ach.jahre.forEach(function (j) {
        var a = C.A[p.id][j], ids = Object.keys(a.pos || {}), kalk = 0, menge = p.mengenPlan[j], umsatz = num(p.preise[j]) * menge;
        ids.forEach(function (id) { kalk += a.pos[id].umsatzMitV; });
        ids.forEach(function (id) { var x = pos[id]; zeile(p, j, menge, x, a.pos[id], kategorieVon(x), kalk ? umsatz * a.pos[id].umsatzMitV / kalk : 0); });
        if (Math.abs(umsatz) >= 0.005 && !kalk) zeile(p, j, menge, null, nullZeile, ohne, umsatz);
      });
    });
    alle.forEach(function (x) {
      var k = kategorieVon(x), a = abg[k] = abg[k] || { kategorie: k, kosten: 0, cbd: 0 };
      ach.jahre.forEach(function (j) { a.kosten += x.kosten[j]; });
    });
    zeilen.forEach(function (z) { if (z.position) abg[z.kategorie].cbd += z.selbstkosten; });
    var abgleich = Object.keys(abg).map(function (k) { var a = abg[k]; a.differenz = a.cbd - a.kosten; a.ok = Math.abs(a.differenz) < 0.01; return a; });
    var kat2 = Object.keys(kategorien).map(function (k) {
      var s = kategorien[k];
      s.status = Math.abs(s.differenz) < 0.5 ? 'gleich' : (s.begruendung ? 'begruendet' : 'offen');
      return s;
    });
    if (P.kundenformat) {
      if (!KF.ausweis) hinweise.push('Kundenformat: Regel für den Kostenausweis noch nicht festgelegt (Nr. 10); ausgewiesen werden die Selbstkosten');
      var offen = kat2.filter(function (s) { return s.status === 'offen'; });
      if (offen.length) hinweise.push('Open Book: Differenz zwischen ausgewiesenen Kosten und Selbstkosten ohne Begründung: ' + offen.map(function (s) { return s.kategorie + ' ' + euro(s.differenz); }).join(', '));
    }
    return { regel: regel, festgelegt: !!KF.ausweis, zeilen: zeilen, kategorien: kat2, abgleich: abgleich };
  }

  // Kosten bei anderen Mengen (Szenario, Monte-Carlo): mengen = { Preisbaustein: Faktor auf die Planmenge | { Jahr: Menge } }.
  // Die Kosten folgen den Mengen über Treiber und gesetzte Fixanteile; die übrigen Eingaben bleiben, auch die Preise.
  function szenario(P, ach, alle, vt, liste, plan, mengen, ctx) {
    var scen = {}, out = { mengen: scen, kosten: {}, risiko: {}, umlagen: {}, zinsen: {}, kostentraeger: {}, selbstkosten: 0, zinsenSumme: 0, optionen: 0 };
    liste.forEach(function (p) {
      var m = mengen[p.id];
      if (m === undefined || m === null) { scen[p.id] = p.mengenPlan; return; }
      scen[p.id] = {};
      ach.jahre.forEach(function (j) { scen[p.id][j] = typeof m === 'number' ? m * p.mengenPlan[j] : (m[j] !== undefined ? num(m[j]) : p.mengenPlan[j]); });
    });
    var Cs = cbd(P, ach, alle, vt, liste, plan, scen);
    ach.jahre.forEach(function (j) {
      var k = 0, r = 0, u = 0, zi = 0;
      alle.forEach(function (x) {
        var v = vt[x.id], ve = v && Cs.K[x.id] ? { fix: v.fix, anteile: Cs.K[x.id][j] } : v, fk = ve ? kostenFaktor(x, ve, plan, scen, j) : 1;
        var kj = x.kosten[j] * fk, z = zuschlag(kj, saetzeX(P, x, j));
        k += kj; r += z.risiko; u += z.umlagen; if (!ctx.excel && x.zinsen) zi += num(x.zinsen[j]) * fk;
      });
      out.kosten[j] = k; out.risiko[j] = r; out.umlagen[j] = u; out.zinsen[j] = zi; out.selbstkosten += k; out.zinsenSumme += zi;
    });
    liste.forEach(function (p) {
      var K = 0, U = 0, W = 0, M = 0, G = 0, I = 0;
      ach.jahre.forEach(function (j) { var a = Cs.A[p.id][j]; I += a.umsatzIst; K += a.kosten; G += a.ohneRisiko; U += a.umsatzMitV; W += a.umsatzOhneV; M += num(scen[p.id][j]); });
      if (p.option && !p.imLaufzeitumsatz && !ctx.excel) ach.jahre.forEach(function (j) { var a = Cs.A[p.id][j]; out.optionen += a.kosten - a.zinsen; });   // ohne Zinsen, getrennt (Nr. 92)
      out.kostentraeger[p.id] = { menge: M, selbstkosten: K, umsatzIst: I, umsatzKalkuliert: U, walkawayKalkuliert: W,
        selbstkostenJeEinheit: M ? K / M : null, preisKalkuliert: M ? U / M : null, walkawayJeEinheit: M ? W / M : null, untergrenzeJeEinheit: M ? G / M : null };
    });
    return out;
  }

  // Mit Zahlungszielen im Preis hängen Zinsen und Umsatz voneinander ab: Drei Durchgänge genügen, die Zinsen sind klein gegen den Umsatz
  function rechneMitUmlauf(P, o) {
    o = o || {};
    var U = (P && P.kapital || {}).umlauf || {}, mit = !!P && !o.excel && umlaufAktiv(P), z = null;
    if (mit && U.imPreis) for (var i = 0; i < 3; i++) {
      var R0 = rechne(P, Object.assign({}, o, { ohneOption: true, umlaufZinsen: z })); if (R0.gesperrt) return R0;
      var u = umlaufRechnung(P, R0); z = {}; R0.jahre.forEach(function (j) { z[j] = u.jahr[j].zinsen; });
    }
    var R = rechne(P, z ? Object.assign({}, o, { umlaufZinsen: z }) : o);
    if (!R.gesperrt) R.umlauf = mit ? umlaufRechnung(P, R) : null;
    return R;
  }
  function rechne(P, o) {
    o = o || {};
    var pr = pruefe(P);
    if (pr.fehler.length) return { gesperrt: true, fehler: pr.fehler, hinweise: pr.hinweise };
    var ach = zeitachse(P.zeitraum.sop, P.zeitraum.eop, !!o.excel), ctx = { excel: !!o.excel, excelVersion: o.excelVersion || '6.1', jahre: ach.jahre, vorjahr: {}, fremdGeschaetzt: [], ohneSteuerfrei: [], ohneArbeitszeit: [], gegenprobe: {}, mengen: o.mengen || null, vertragsMonate: o.vertragsMonate || null }, hinweise = pr.hinweise.slice();
    if (ctx.excel && ['6.0', '6.1'].indexOf(ctx.excelVersion) < 0) hinweise.push('Excel-Modus: Version ' + ctx.excelVersion + ' unbekannt, gerechnet wie V6.1');
    var PE = P;   // Eingaben vor den Indizes: Der Optionszeitraum löst sie für seine Jahre neu auf
    P = eingabenWirksam(P, ach, ctx);
    var kal = kalender(P, ach.jahre, ctx);
    // mehr Abwesenheit als Arbeitstage: produktive Stunden wären null oder negativ, alle Kosten je Stunde sinnlos
    var leer = ach.jahre.filter(function (j) { return !(kal[j].anwesenheit > 0); });
    if (leer.length) return { gesperrt: true, fehler: ['Kalender: Urlaub, Freistellung, Krankheit und Feiertage übersteigen die Arbeitstage (' + leer.join(', ') + ')'], hinweise: hinweise };
    var k = P.kalender || {}, zon = P.schichtzonen || {}, schicht = {}, sms = P.schichtmodelle || [];
    var tage1 = null;
    sms.forEach(function (m, i) {
      var opt = { azSchicht: k.azSchicht, kundenAT: k.kundenAT, excel: !!ctx.excel };
      if (ctx.excel && ctx.excelVersion !== '6.0' && i > 0 && tage1 !== null) opt.excelTageModell1 = tage1;   // B3 erst ab V6.1
      var r = schichtmodell(m, zon, opt); if (i === 0) tage1 = r.aktiveTage;
      schicht[m.id] = r; if (r.warnung) hinweise.push('Schichtmodell ' + m.name + ': ' + r.warnung);
      if (r.stundenWoche > 0 && !(r.leistungsstunden > 0)) hinweise.push('Schichtmodell ' + m.name + ': keine ganze Schicht je Tag, Leistungsstunden 0 (Excel-Rundung); Funktionen ohne Brutto-FTE rechnen 0 €');
    });
    if (!num(jahresWert(k.feiertage, ach.jahre[0], 0))) hinweise.push('Keine Feiertage hinterlegt: Bundesland/Land fehlt, die Anwesenheit ist zu hoch');
    ctx.anlauf = anlaufKurve(P, ach, ctx);
    ctx.saison = saisonKontext(P, ach, ctx); ctx.kal = kal; ctx.massnahmen = massnahmenKontext(P, ach, ctx);
    var pers = personal(P, ach, kal, schicht, ctx), sp = spitzen(P, ach, kal, pers, ctx), oh = overhead(P, ach, ctx), cx = capex(P, ach, ctx), pos = positionen(P, ach, ctx, pers), imp = implementierung(P, ach, ctx, kal, pers, hinweise);
    var umlauf = ctx.excel ? [] : kapitalbindung(o.umlaufZinsen, ach.jahre), mnk = massnahmenZeile(P, ach, ctx);
    nurRest([].concat(cx, pos.filter(function (x) { return x.bezug === 'einmalig'; })), o.vertrag);
    var alle = [].concat(pers, oh, cx, pos, imp, umlauf, mnk);
    // R8, Nr. 60: Nutzungsdauer gegen Vertrag und Verwertung
    if (!ctx.excel) hinweise.push.apply(hinweise, capexHinweise(P, ach, cx));
    // R10: Anlauf auf FTE oder Stunden aus der Übergabe; enthält die Planung im Prozesszeitentool den Anlauf schon, zählt er doppelt
    // Abschnitt N: ohne P.anlauf.auchPzt wirkt der Anlauf nicht auf Werte aus dem Prozesszeitentool
    if (ctx.anlauf && ctx.anlauf.aktiv) {
      var ueb = pers.filter(function (x) { return x.bedarf === 'pzt' || (x.bedarf === 'stunden' && (P.personal || []).some(function (f) { return f.id === x.id && stundenAusPzt(f); })) || (x.typ === 'fremdpersonal' && x.quelleStunden === 'prozesszeitentool' && (P.personal || []).some(function (f) { return f.id === x.id && f.pzt; })); });
      var ohne = ueb.filter(function (x) { return x.ohneAnlauf; }).map(function (x) { return x.name; }), mit = ueb.filter(function (x) { return !x.ohneAnlauf; }).map(function (x) { return x.name; });
      if (mit.length) hinweise.push('Anlauf wirkt auch auf FTE und Stunden aus der Übergabe: ' + mit.join(', ') + '. Enthält die Planung im Prozesszeitentool den Anlauf schon, zählt er doppelt');
      if (ohne.length) hinweise.push('Anlauf wirkt nicht auf Funktionen aus dem Prozesszeitentool: ' + ohne.join(', ') + '. Die Abdeckungsplanung gilt dort als vollständig; einschalten unter Anlauf („auch auf die Übernahme“)');
    }
    if (ctx.saison.aktiv) hinweise.push.apply(hinweise, saisonHinweise(P, ctx, pers));
    // R15 (Volltest 16.12.2026): Brutto-FTE aus dem Prozesszeitentool gegen seine Abdeckungsstunden. Fehlt dort die Abwesenheit (Brutto = Netto), decken die
    // bezahlten FTE mit ihren produktiven Stunden die geforderte Besetzung nicht, und die Personalkosten sind zu niedrig.
    (P.personal || []).forEach(function (f) {
      var x = f && pers.filter(function (r) { return r.id === f.id && r.bedarf === 'pzt'; })[0];
      if (!x || f.stunden === undefined || f.stunden === null) return;
      var schlimm = null;
      // Mit der Arbeitszeit aus der Übergabe genau (Anwesenheit je Kopf im Zeitraum, Toleranz für Rundung), sonst mit dem Kalender der Kalkulation (5 %)
      ach.jahre.forEach(function (j) {
        var z = x.jahre[j], soll = num(jahresWert(f.stunden, j, 0)); if (!z || !(soll > 0)) return;
        var b0 = z.anlaufFaktor * z.saisonFaktor ? z.fteBrutto / (z.anlaufFaktor * z.saisonFaktor) : z.fteBrutto, genau = z.anwesenheitZeitraum > 0;
        var hK = genau ? z.anwesenheitZeitraum : z.prodStunden * ach.monate[j] / 12, ist = b0 * hK;
        if (ist < soll * (genau ? 0.995 : 0.95) && (!schlimm || ist / soll < schlimm.q)) schlimm = { j: j, soll: soll, ist: ist, b: b0, h: genau ? z.anwesenheitZeitraum : z.prodStunden, genau: genau, q: ist / soll };
      });
      var ganz = function (v) { return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
      if (schlimm) hinweise.push((f.name || f.id) + ': Die Brutto-FTE aus dem Prozesszeitentool decken die Abdeckungsstunden nicht (' + schlimm.j + ': ' + ganz(schlimm.soll) + ' h gefordert, ' +
        schlimm.b.toFixed(2).replace('.', ',') + ' FTE × ' + ganz(schlimm.h) + ' h produktiv' + (!schlimm.genau && ach.monate[schlimm.j] < 12 ? ' × ' + ach.monate[schlimm.j] + '/12 Monate' : '') + ' = ' + ganz(schlimm.ist) + ' h, ' + pct(1 - schlimm.q) + ' zu wenig' +
        '). Enthält die Planung im Prozesszeitentool die Abwesenheit (Urlaub, Krankheit)? Sonst sind die Personalkosten zu niedrig');
    });

    // Zuschläge je Position und Block (Preisbildung)
    var bloecke = {};
    BLOECKE.forEach(function (b) { bloecke[b] = {}; ach.jahre.forEach(function (j) { bloecke[b][j] = zuschlag(0, saetze(P, b, j)); }); });
    alle.forEach(function (x) {
      x.preis = {};
      ach.jahre.forEach(function (j) {
        var z = zuschlag(x.kosten[j], saetzeX(P, x, j)); x.preis[j] = z;
        var B = bloecke[x.block][j]; Object.keys(z).forEach(function (f) { B[f] += z[f]; });
      });
    });

    // Gewinn- und Verlustrechnung. Excel-Modus wie MGMT: Kosten mit CAPEX ohne Restwertabzug und mit kalkulatorischen Zinsen.
    // Standard: eine Kostendefinition für Übersicht und Preise (Zinsen in den Selbstkosten, Restwert abgezogen)
    var gv = {};
    ach.jahre.forEach(function (j) {
      var g = { kosten: 0, gewinn: 0, risiko: 0, umlagen: 0, verhandlung: 0, zinsen: 0, restwert: 0 };
      BLOECKE.forEach(function (b) { var B = bloecke[b][j]; g.kosten += B.kosten; g.gewinn += B.gewinn; g.risiko += B.risiko; g.umlagen += B.umlagen; g.verhandlung += B.verhandlung; });
      cx.forEach(function (c) { g.zinsen += c.zinsen[j]; g.restwert += c.restwert[j]; }); umlauf.forEach(function (c) { g.zinsen += c.zinsen[j]; });
      g.zinsenKalk = ctx.excel ? 0 : g.zinsen;   // nicht im EBITA (Nr. 25)
      g.umsatzPreise = g.kosten + g.gewinn + g.risiko + g.umlagen + g.verhandlung;   // was über Preise verteilt wird (CBD)
      g.kostenMgmt = ctx.excel ? g.kosten + g.restwert + g.zinsen : g.kosten;
      g.umsatzOhneV = g.kostenMgmt + g.gewinn + g.risiko + g.umlagen;                // MGMT Zeile 100
      g.umsatzMitV = g.umsatzOhneV + g.verhandlung;                                  // MGMT Zeile 101
      gv[j] = g;
    });

    var preise = null;
    if (ctx.excel) {
      var abw = sum(ach.jahre.map(function (j) { return gv[j].umsatzMitV - gv[j].umsatzPreise; }));
      if (Math.abs(abw) > 0.5) hinweise.push('Umsatz der Übersicht liegt ' + abw.toFixed(2) + ' € über der Summe der Preise (kalkulatorische Zinsen und Restwert werden nicht über Preise verteilt)');
      // Verteilung auf Preisbausteine (CBD) und Preise (PREISE) wie V6.1: Umsatz mit Verhandlung über die Laufzeit, fix/variabel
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
      preise = Object.keys(pb).map(function (id) {
        var p = pb[id], u = p.fix + p.variabel;
        return { id: id, name: p.name, umsatz: u, menge: p.menge, preis: p.menge ? u / p.menge : null, preisFix: p.menge ? p.fix / p.menge : null, preisVariabel: p.menge ? p.variabel / p.menge : null };
      });
    }

    var KT = kostentraeger(P, ctx, ach, alle, pers, cx, bloecke, imp, hinweise);
    var oto = otoWerte(P, ach, gv, pos, ctx, hinweise, KT);
    // FTE und Vollkosten-Stundensatz wie MGMT Zeilen 15–24: Angebot p. a. ÷ (Gesamt-FTE × Netto-Stunden je FTE), beides im Mittel der
    // Laufzeit nach Monaten gewichtet; Fremdpersonal zählt mit seinen Stunden ÷ Netto-Stunden
    var fD = 0, fI = 0, hS = 0;
    ach.jahre.forEach(function (j) {
      // Fremdpersonal: Einsatzstunden des Projektjahrs ÷ produktive Stunden derselben Monate (R2, wie varianten.js)
      var m = ach.monate[j], h = kal[j].prodStunden, hm = h * m / 12;
      pers.forEach(function (x) { fD += (x.typ === 'fremdpersonal' ? (hm ? x.ressource[j] / hm : 0) : x.ressource[j]) * m; });
      oh.forEach(function (x) { fI += x.ressource[j] * m; });
      hS += h * m;
    });
    var lm = ach.laufzeitMonate || 1;
    oto.fte = { direkt: fD / lm, indirekt: fI / lm, gesamt: (fD + fI) / lm };
    oto.nettoStunden = hS / lm;
    oto.umsatzJeFte = oto.fte.gesamt ? oto.angebot.umsatz / oto.fte.gesamt : null;
    oto.vollkostenStundensatz = oto.fte.gesamt && oto.nettoStunden ? oto.angebot.umsatz / (oto.fte.gesamt * oto.nettoStunden) : null;
    if (!ctx.excel) {
      preise = KT.liste.map(function (p) { return { id: p.id, name: p.name, umsatz: p.umsatzKalkuliert, menge: p.menge, preis: p.preisKalkuliert, preisFix: p.preisFix, preisVariabel: p.preisVariabel }; });
      if (ctx.fremdGeschaetzt.length) hinweise.push('Einsatzstunden des Fremdpersonals aus FTE geschätzt: ' + ctx.fremdGeschaetzt.join(', ') + '. Mit Planung kommen die Abdeckungsstunden aus dem Prozesszeitentool');
      if (ctx.ohneArbeitszeit.length) hinweise.push('Übergabe ohne Arbeitszeit je Kopf (ältere Datei): ' + ctx.ohneArbeitszeit.join(', ') + '. Produktive Stunden und bezahlte Abwesenheit aus dem Kalender der Kalkulation; die Übergabe im Prozesszeitentool neu speichern und laden');
      Object.keys(ctx.gegenprobe).forEach(function (id) {
        var g = ctx.gegenprobe[id], z2 = function (v) { return v.toFixed(2).replace('.', ','); };
        hinweise.push(g.name + ': Gegenprobe ' + g.jahr + ' – ' + z2(g.brutto) + ' Brutto-FTE auf ' + z2(g.netto) + ' FTE netto ergeben einen Bruttofaktor von ' + pct(g.bf) +
          ', Schichtmodell und Kalender ' + pct(g.erwartet) + (g.bf < 0 ? '. Weniger Köpfe als besetzte Plätze' : '. Urlaub, Krankheit und Betriebstage prüfen'));
      });
      if (sp.ohneSatz.length) hinweise.push('Spitze ohne Stundensatz für Fremdpersonal: ' + sp.ohneSatz.join(', ') + '. Gerechnet mit dem eigenen AG-Lohn; Stundensatz unter „Spitzen“ angeben');
      if (sp.ueberGrenze.length) hinweise.push('Spitze über Überstunden mehr als ' + pct(SPITZE_VORGABE.grenzeUeberstunden) + ' über der Besetzung: ' + sp.ueberGrenze.join(', '));
      if (ctx.ohneSteuerfrei.length) hinweise.push('Steuerfreier Anteil der Schichtzuschläge fehlt: ' + ctx.ohneSteuerfrei.join(', ') + '. Sozialversicherung auf den ganzen Zuschlag; das Prozesszeitentool liefert den Anteil mit der nächsten Übergabe');
      if (num((P.kapital || {}).roce)) hinweise.push('ROCE-Satz ist hinterlegt, wird aber nicht mehr gerechnet (Entscheidung E1)');
      Object.keys(ctx.vorjahr).forEach(function (l) { hinweise.push(l + ' ' + ctx.vorjahr[l].join(', ') + ': wie Vorjahr übernommen'); });
      var rote = KT.ueberleitung.zeilen.filter(function (z) { return z.ampel === 'rot'; }).length;
      if (rote) hinweise.push('Überleitung: ' + rote + (rote === 1 ? ' rote Zeile sperrt' : ' rote Zeilen sperren') + ' die Freigabe');
    }
    return { jahre: ach.jahre, monate: ach.monate, laufzeitMonate: ach.laufzeitMonate, kalender: kal, schicht: schicht, personal: pers, overhead: oh, capex: cx, positionen: pos, implementierung: imp, kapitalbindung: umlauf, massnahmen: mnk,
      bloecke: bloecke, gv: gv, oto: oto, kostentraeger: KT.liste, laufzeitumsatz: KT.laufzeitumsatz, ueberleitung: KT.ueberleitung, cbd: KT.cbd, szenario: KT.szenario, verteilungSchluessel: KT.schluessel,
      saetzeAbweichungen: satzAbweichungen(P, ach, alle), regiesaetze: regiesaetze(P, ach, alle), option: ctx.excel || o.ohneOption ? null : optionszeitraum(PE, ach, KT, cx.concat(pos)),
      anlauf: anlaufErgebnis(ctx.anlauf, pers, ach), spitze: sp, preise: preise, hinweise: hinweise, fehler: [], gesperrt: false };
  }
  // Mehrkosten des Anlaufs: Kosten des direkten Personals × (1 − 1 / Faktor) je Jahr; es zählt der Faktor, der je Funktion wirklich wirkt
  function anlaufErgebnis(A, pers, ach) {
    var mk = {}, s = 0;
    ach.jahre.forEach(function (j) {
      var x = 0;
      pers.forEach(function (p) { var z = p.jahre[j] || {}, f = z.anlaufFaktor || 1; if (f !== 1) x += (p.kosten[j] - (z.spitze ? z.spitze.kosten : 0)) * (1 - 1 / f); });
      mk[j] = x; s += x;
    });
    return { leistungsgrad: A.leistungsgrad, monate: A.monate, aktiv: A.aktiv, faktor: A.faktor, mehrMonate: A.mehrMonate, mehrkosten: mk, mehrkostenSumme: s };
  }

  // Jahreswerte, die mit den Monaten wachsen (Mengen, Einsatzstunden, Ereignisse), für die Rechnung bis „Option bis“: Das angebrochene
  // letzte Vertragsjahr zählt dort voll, Optionsjahre ohne Angabe folgen je Monat dem letzten Vertragsjahr, wie der Umsatz der Option
  function optionsReihe(m, ach, achX) {
    if (m === undefined || m === null) return m;
    var jl = ach.jahre[ach.jahre.length - 1], o = {}, letzt = ach.monate[jl] ? num(wieVorjahr(m, jl, ach.jahre, 0)) / ach.monate[jl] : 0;
    achX.jahre.forEach(function (j) {
      if (j < jl) { var v = wieVorjahr(m, j, ach.jahre, undefined); if (v !== undefined) o[j] = v; } else if (j > jl && typeof m === 'object' && typeof m[j] === 'number') o[j] = m[j];
      else o[j] = letzt * achX.monate[j];
    });
    return o;
  }
  function optionsMengen(PX, ach) {
    var achX = zeitachse(PX.zeitraum.sop, PX.zeitraum.eop);
    function setze(x, f) { if (x && hatWert(x[f])) x[f] = optionsReihe(x[f], ach, achX); }
    (PX.preise || []).forEach(function (p) { if (p.art !== 'einmal') setze(p, 'mengen'); });
    (PX.personal || []).forEach(function (f) { ['stunden', 'pausenStunden', 'mindestbesetzungStunden'].forEach(function (k) { setze(f, k); }); });
    (PX.positionen || []).forEach(function (p) { setze(p, 'einsatzstunden'); if (bezugVon(p) === 'ereignis') setze(p, 'menge'); });
    (PX.capex || []).forEach(function (c) { setze(c, 'einsatzstunden'); });
    (PX.fahrten || []).forEach(function (l) { setze(l, 'fahrten'); setze(l, 'kilometer'); });
  }
  // Im angebrochenen letzten Vertragsjahr hat der Vertrag Abschreibung, Restwert und einmalige Kosten schon getragen. Für die Option bleibt
  // die Differenz zum vollen Jahr; geteilt durch den Monatsanteil, weil die Option das Jahr danach anteilig zählt (Nr. 111)
  function nurRest(posten, v) {
    if (!v || !(v.anteil > 0 && v.anteil < 1)) return;
    posten.forEach(function (x) {
      var alt = byId(v.posten, x.id);
      ['kosten', 'kostenMgmt', 'zinsen', 'restwert'].forEach(function (f) { if (x[f]) x[f][v.jahr] = (num(x[f][v.jahr]) - num(alt && alt[f] && alt[f][v.jahr])) / v.anteil; });
    });
  }
  // Optionszeitraum über EOP (Nr. 27): Verlängerung, die der Kunde ziehen kann; nicht im Laufzeitumsatz und nicht in der Freigabe.
  // Preise: Preis des letzten Vertragsjahres, fortgeschrieben mit dem Index der Gleitklausel (Kundenformel: deren Index) des
  // Preisbausteins. Kosten und Risiko: aus einer Rechnung bis „Option bis“, ohne Implementierung; Umlagen vom Umsatz der Option; die Abschreibung bleibt in
  // ihren Jahren. Mengen ohne Angabe für die Optionsjahre wie das letzte Vertragsjahr. Ein angebrochenes Jahr zählt anteilig.
  function optionszeitraum(P, ach, KT, posten) {
    var bis = (P.zeitraum || {}).optionBis; if (!bis) return null;
    var PX = JSON.parse(JSON.stringify(P));
    PX.zeitraum.eop = bis; delete PX.zeitraum.optionBis;
    PX.implementierung = PX.implementierung || {}; PX.implementierung.umlage = 'jahr1';
    optionsMengen(PX, ach);
    var jl = ach.jahre[ach.jahre.length - 1], mX = zeitachse(PX.zeitraum.sop, bis).monate[jl];
    var RX = rechne(PX, { ohneOption: true, vertragsMonate: ach.monate, vertrag: { jahr: jl, anteil: (mX - ach.monate[jl]) / mX, posten: posten } });
    if (RX.gesperrt) return { fehler: RX.fehler };
    var jahre = [], anteil = {}, monate = {};
    RX.jahre.forEach(function (j) {
      var m = RX.monate[j] - (ach.monate[j] || 0);
      if (j >= jl && m > 1e-9) { jahre.push(j); monate[j] = m; anteil[j] = RX.monate[j] ? m / RX.monate[j] : 0; }
    });
    var achX = { jahre: RX.jahre, monate: RX.monate }, idx = {};
    var preise = [], jeJahr = {}, umsatz = 0, kosten = 0, risiko = 0, umlagen = 0;
    jahre.forEach(function (j) { jeJahr[j] = { monate: monate[j], umsatz: 0, selbstkosten: 0, risiko: 0, umlagen: 0, ebita: 0, marge: null }; });
    KT.liste.forEach(function (p) {
      if (!p.imLaufzeitumsatz || p.art === 'einmal') return;
      var basis = p.preise[jl];
      if (typeof basis !== 'number') return;
      var regel = p.preisregel === 'kunde' ? 'kunde' : 'gleitklausel', key = regel + '|' + p.personalanteil + '|' + p.festanteil;
      var I = idx[key] = idx[key] || preisIndex(PX, achX, regel, p.personalanteil, p.festanteil), z = { id: p.id, name: p.name, einheit: p.einheit || '', basis: basis, preise: {}, mengen: {}, umsatz: 0 };
      jahre.forEach(function (j) {
        var pr = rundeStellen(basis * (I[jl] ? I[j] / I[jl] : 1), p.stellen), q = byId(P.preise, p.id) || {}, eigen = j > jl && q.mengen && typeof q.mengen === 'object' && typeof q.mengen[j] === 'number';
        var m = p.art === 'einmal' ? 0 : (eigen ? q.mengen[j] : (ach.monate[jl] ? num(p.mengen[jl]) / ach.monate[jl] * monate[j] : 0));
        z.preise[j] = pr; z.mengen[j] = m; var ul = p.umlageSatz[jl], ub = pr * m * (ul.hv + ul.bu + ul.nl);
        z.umsatz += pr * m; jeJahr[j].umsatz += pr * m; jeJahr[j].umlagen += ub;
      });
      umsatz += z.umsatz; preise.push(z);
    });
    jahre.forEach(function (j) {
      var J = jeJahr[j], mj = RX.ueberleitung.margeJahr[j], im = RX.bloecke.implementierung[j];
      J.selbstkosten = (mj.selbstkosten - im.kosten + optionsBlock(RX, j, 'implementierung')) * anteil[j]; J.risiko = (mj.risiko - im.risiko) * anteil[j];
      J.ebita = J.umsatz - J.selbstkosten - J.umlagen; J.marge = J.umsatz ? J.ebita / J.umsatz : null;
      kosten += J.selbstkosten; risiko += J.risiko; umlagen += J.umlagen;
    });
    var ebita = umsatz - kosten - umlagen, vj = RX.hinweise.filter(function (h) { return /wie Vorjahr übernommen/.test(h); });
    return { bis: bis, jahre: jahre, monate: monate, jeJahr: jeJahr, preise: preise, umsatz: umsatz, selbstkosten: kosten, risiko: risiko, umlagen: umlagen,
      ebita: ebita, marge: umsatz ? ebita / umsatz : null,
      hinweise: ['Optionszeitraum bis ' + bis + ': Preise des letzten Vertragsjahres ' + jl + ', fortgeschrieben mit dem Index der Gleitklausel; Mengen ohne Angabe je Monat wie im letzten Vertragsjahr (Annahme Nr. 27)']
        .concat(vj.length ? ['Optionszeitraum, wie Vorjahr übernommen (Jahreswerte angeben, wenn sie nicht gleich bleiben): ' + vj.map(function (h) { return h.replace(/:\s*wie Vorjahr übernommen.*$/, ''); }).join('; ')] : []) };
  }

  // Art einer Übersteuerung (Nr. 26): 'handling' (Kosten + x %), 'ohne' (alle Sätze 0), 'ohneMarge' (Gewinn, Risiko und Verhandlung 0,
  // Umlagen wie Block bzw. Standard), sonst 'individuell' (auch Sätze je Jahr); null ohne Übersteuerung
  function satzArt(o) {
    if (!o || typeof o !== 'object') return null;
    var def = function (f) { return o[f] !== undefined && o[f] !== null; }, null0 = function (f) { return o[f] === 0; };
    if (def('handling')) return 'handling';
    var felder = SATZ_FELDER.filter(def);
    if (!felder.length) return null;
    if (felder.some(function (f) { return typeof o[f] === 'object'; })) return 'individuell';
    if (SATZ_FELDER.every(null0)) return 'ohne';
    if (MARGEN.every(null0) && !['hv', 'bu', 'nl'].some(def)) return 'ohneMarge';
    return 'individuell';
  }

  // Abweichende Sätze je Kostenblock (gegen den Standard) und je Kostenposition (gegen ihren Block): Art, Begründung, Umlagen auf 0
  // (nur richtig, wenn die Gesellschaft auf diesen Umsatz keine Umlage erhebt) und Unterdeckung (negativer Gewinn, wenn das Handling
  // die Umlagen nicht deckt)
  function satzAbweichungen(P, ach, alle) {
    var S = P.saetze || {}, out = [];
    function umlagen(s) { return num(s.hv) + num(s.bu) + num(s.nl); }
    function gleich(a, b) { return SATZ_FELDER.every(function (f) { return Math.abs(num(a[f]) - num(b[f])) < 1e-12; }); }
    function eintrag(e, eff, ref, items) {
      e.umlagenNull = ach.jahre.some(function (j) { return umlagen(eff(j)) === 0 && umlagen(ref(j)) > 0; });
      e.unterdeckung = sum(items.map(function (x) { return sum(ach.jahre.map(function (j) { return Math.min(0, x.preis[j].gewinn); })); }));
      var h = ach.jahre.map(function (j) { return eff(j).handling; }).filter(function (v) { return v !== undefined; });
      e.handling = h.length ? h[0] : null;
      out.push(e);
    }
    BLOECKE.forEach(function (b) {
      var o = S[b], art = satzArt(o);
      if (!art) return;
      var eff = function (j) { return saetze(P, b, j); }, ref = function (j) { return saetze(P, '_', j); };
      if (art === 'individuell' && ach.jahre.every(function (j) { return gleich(eff(j), ref(j)); })) return;
      eintrag({ ebene: 'block', id: b, name: KOSTENARTEN[b] || b, block: b, art: art, begruendung: o.begruendung || '' }, eff, ref,
        alle.filter(function (x) { return x.block === b && !satzArt(x.saetze); }));
    });
    alle.forEach(function (x) {
      var art = satzArt(x.saetze);
      if (!art || x.auto) return;
      eintrag({ ebene: 'position', id: x.id, name: x.name, typ: x.typ, block: x.block, art: art, begruendung: x.saetze.begruendung || '' },
        function (j) { return saetzeX(P, x, j); }, function (j) { return saetze(P, x.block, j); }, [x]);
    });
    return out;
  }

  // Wirkung einer Übersteuerung auf EBITA, Marge und Laufzeitumsatz: Rechnung mit und ohne sie. ziel = { block } oder { position }.
  function wirkungSaetze(P, ziel, o) {
    var R1 = rechne(P, o), Q = JSON.parse(JSON.stringify(P)), weg = false;
    if (ziel.block) { if (Q.saetze && Q.saetze[ziel.block]) { delete Q.saetze[ziel.block]; weg = true; } }
    else ['personal', 'overhead', 'capex', 'positionen'].forEach(function (l) {
      (Q[l] || []).forEach(function (x) { if (x && x.id === ziel.position && x.saetze) { delete x.saetze; weg = true; } });
    });
    if (!weg || R1.gesperrt) return null;
    var R0 = rechne(Q, o);
    if (R0.gesperrt) return null;
    var U1 = R1.ueberleitung, U0 = R0.ueberleitung;
    return { ebita: U1.ebita - U0.ebita, marge: U1.marge - U0.marge, laufzeitumsatz: R1.laufzeitumsatz.angebot - R0.laufzeitumsatz.angebot };
  }

  // Preisindex je Jahr für Gleitklausel ('gleitklausel') oder Kundenformel ('kunde'), z. B. für die Risikorechnung mit anderer Lohnsteigerung
  function preisIndexFuer(P, regel, personalanteil, festanteil, o) {
    if (festanteil !== null && typeof festanteil === 'object') { o = festanteil; festanteil = 0; }
    o = o || {}; return preisIndex(P, zeitachse(P.zeitraum.sop, P.zeitraum.eop, !!o.excel), regel, personalanteil, festanteil);
  }

  var API = { haeltZiel: haeltZiel, heute: heute, overheadTage: overheadTage, wirksam: KZ.wirksam, KM: KM, BEZUG_VERBRAUCH: BEZUG_VERBRAUCH, SCHLUESSEL: SCHLUESSEL, STAFFEL_ARTEN: ST.ARTEN, STAFFEL_PERIODEN: ST.PERIODEN, RUNDUNG: RUNDUNG, rundePreis: rundePreis, staffelUmsatz: staffelUmsatz, ANLAUF_VORGABE: ANLAUF_VORGABE, SPITZE_ARTEN: SPITZE_ARTEN, SPITZE_VORGABE: SPITZE_VORGABE, monatsGewichte: monatsGewichte, rechne: rechneMitUmlauf, pruefe: pruefe, saetze: saetze, satzArt: satzArt, wirkungSaetze: wirkungSaetze, zeitachse: zeitachse, preisIndex: preisIndexFuer, schichtmodell: schichtmodell, zuschlag: zuschlag, wochenendtage: wochenendtage,
    STELLEN_GRENZE: STELLEN_GRENZE, SV_GRENZE_STUNDE: SV_GRENZE_STUNDE, hoechstsatz3b: hoechstsatz3b, BLOECKE: BLOECKE, ARTEN: ARTEN, STATUS: STATUS, REGELN: REGELN, HERKUNFT: HERKUNFT, BEDARF: BEDARF, PAUSE: PAUSE, GEGENPROBE_TOLERANZ: GEGENPROBE_TOLERANZ, bedarfVon: bedarfVon, AUSWEIS: AUSWEIS, KOSTENARTEN: KOSTENARTEN,
    VERRECHNUNG: VERRECHNUNG, POS_BLOECKE: POS_BLOECKE, OPEX_ARTEN: OPEX_ARTEN, VERWERTUNG: VERWERTUNG, BEZUG: BEZUG, verwertungVon: verwertungVon, SATZ_FELDER: SATZ_FELDER, MARGEN: MARGEN, KRANK_VORGABE: KRANK_VORGABE, einmaligVon: einmaligVon };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PZKALK = API;
})(typeof window !== 'undefined' ? window : this);
