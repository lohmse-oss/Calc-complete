/* Übernahme aus dem Prozesszeitentool und dem Lagerplaner (KONZEPT-RECHENKERN.md Abschnitt 7 und 10, ENTSCHEIDUNGEN Nr. 16).
 * Reine Funktionen ohne Oberfläche; Browser: window.PZKALKUE (lädt nach window.PZKALK und window.PZKALKV), Node: require.
 *
 * Abgleich (beide Werkzeuge): Je übernommenem Eintrag hält abgleich.werte fest, was das Werkzeug für seine führenden Felder
 * zuletzt geliefert hat. Weicht der Wert in der Kalkulation davon ab, ist er übersteuert (Begründung in uebersteuert[Feld]).
 * Eine neue Übernahme überschreibt übersteuerte Werte nicht still: Sie bleiben und werden als Konflikt gemeldet, wenn das
 * Werkzeug inzwischen etwas anderes liefert. Jahreswerte gleichen sich je Jahr ab: Jahre, die noch dem zuletzt Gelieferten
 * entsprechen, folgen dem Werkzeug; nur abweichende Jahre bleiben und ergeben einen Konflikt, wenn sich dort die Lieferung
 * ändert. o.uebersteuerung = 'uebernehmen' nimmt alle Werte des Werkzeugs,
 * o.uebernehmen = ['Kennung.Feld', …] einzelne. uebersteuerungen(P) listet alle übersteuerten Werte.
 *   erkenne(x) → 'prozesszeitentool' | 'lagerplaner' | 'leitstand' | null    (Datei an Format bzw. Aufbau erkennen)
 *   uebernimmLeitstand(P, U, o) → wie uebernimm: Vorgaben des Leitstands (ls-vorgaben), Preisbausteine mit Mengen je Jahr (ENTSCHEIDUNGEN Nr. 57)
 *   bereinige(U, art?) → Kopie mit lesbarem Aufbau; Unlesbares ist übergangen und in _lesehinweise benannt (uebernimm* übernimmt sie als Hinweis)
 *   leer(U)    → true, wenn die Übergabe nichts Übernehmbares enthält (keine Funktion; keine Fläche, Investition, Fahrzeuganzahl)
 *   Beide Übergaben tragen formatVersion; eine höhere als FORMAT_VERSION wird gelesen, soweit bekannt, und als Hinweis gemeldet.
 *   Prozesszeitentool: Formatversion 1 (mit Brutto-FTE, Arbeitszeit je Kopf und Schichtzuschlag) und 2 (ohne Tarif, ENTSCHEIDUNGEN Nr. 50):
 *   zeilen ohne fteBrutto bekommen bedarf = 'stunden' (Brutto-FTE = abdeckungsStunden ÷ produktive Stunden je Kopf der Kalkulation); der
 *   Schichtzuschlag entsteht aus zeilen[].einsatz = { Jahr: [{ regime, land, region, bloecke: { Schichtblock: Personenstunden } }] } und
 *   betrieb = { land, region, sop, eop, regime: { Id: Betriebszeiten-Modell } } mit dem Zuschlagswerk der Kalkulation (P.zuschlagswerk).
 *   Pause (ab Prozesszeitentool 2.18, ENTSCHEIDUNGEN Nr. 58): abdeckungsStunden und einsatz sind Arbeitsstunden ohne Pause. Daneben stehen
 *   pause = { regel: 'gemeinsam' | 'versetzt', minutenJeSchicht, schichtzeit } und je Zeile pausenStunden und anwesenheitsStunden je Jahr.
 *   Die Pausenstunden gehen fest in personal[].pausenStunden; ob sie bezahlt werden, entscheidet die Kalkulation (lohn.pause).
 *
 * Eingabe ist das Ergebnis von PZUEB.uebergabe(M, R) im Prozessplaner (src/uebergabe.js), als JSON:
 *   { jahre, pbs: [{ id, name, einheit?, mengen?: { Jahr: Menge } }], zeilen: [{ id, funktionId, funktion, kalkulation, lohngruppe?, schichtmodell, land, bereiche,
 *     koepfe, stunden, abdeckungsStunden, fteNetto, fteBrutto, zuschlagAnteil, anteile }], schichtmodelle, arbeitstage, hinweise,
 *     projekt?: { name, kunde, sop, eop } }   projekt optional: mit SOP/EOP gehen Rumpfjahre nicht ins Mittel der Arbeitstage
 *
 *   uebernimm(P, U, o) → { projekt, aenderungen, hinweise, zuordnung, konflikte }    P bleibt unverändert
 *     o.lohngruppen = { Funktions-Id oder Name in der Kalkulation: Lohngruppe }   für neue Funktionen
 *     o.herkunft    = { Funktions-Id oder Name: 'eigen' | 'fremd' }, o.stundensaetze = { …: Satz des Dienstleisters }
 *     o.zuordnung   = { Zeilen-Id des Prozesszeitentools: Personal-Id in der Kalkulation }   bestehende Einträge verknüpfen
 *     o.preisbausteine = { Preisbaustein-Id des Prozesszeitentools: Preisbaustein-Id der Kalkulation | 'neu' | '-' }
 *                     ohne Angabe gilt gleiche Kennung, sonst gleicher Name; 'neu' legt ihn an, '-' ordnet nicht zu
 *     Ergebnis zusätzlich: preisbausteine = [{ pzt, name, preis, wie: 'kennung' | 'name' | 'zuordnung' | 'neu' | null }]
 *     o.geraete     = { Geräte-Id des Prozesszeitentools: 'leasing' | 'kauf' | '-' }   Beschaffung neuer Geräte bzw. nicht übernehmen
 *     o.geraeteZuordnung = { Geräte-Id: Kennung einer bestehenden Leasingposition (Betrieb, kein Verbrauch) oder Investition ohne Verknüpfung }
 *     Ergebnis zusätzlich: geraete = [{ geraet, name, anzahl, wie: 'neu' | 'bestand' | 'zuordnung' | 'lagerplaner' | 'aus', liste, id, lpAnzahl }]
 *       wie 'lagerplaner': Eintrag des Lagerplaners mit demselben Fahrzeugtyp; die Anzahl führt das Prozesszeitentool (Nr. 54),
 *       lpAnzahl = Angabe des Lagerplaners, standorte = Zahl der Standorte, wenn mehrere denselben Typ nennen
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
 * Stunden je Zeitart (optional, ab Prozesszeitentool 3.2, ENTSCHEIDUNGEN Nr. 67): zeilen[].zeitarten = { Jahr: { werktag, werktagNacht,
 *   samstag, …, feiertagNacht } }, Summe = abdeckungsStunden, Nachtzeit in betrieb.nacht. Sie stehen fest an der Funktion und dienen der
 *   Anzeige; der Schichtzuschlag rechnet weiter aus einsatz mit der Nachtzeit des Zuschlagswerks.
 * Geräte (optional, Prozesszeitentool 3): geraete = [{ id, name, ffzTyp?, verfuegbarkeit, anzahl: { Jahr }, einsatzstunden: { Jahr },
 *   anteile: { Jahr: { Preisbaustein: Anteil } } }]. Je Gerät mit Bedarf entsteht eine Leasingposition (Betrieb, Menge je Jahr) oder,
 *   bei Kauf, eine Investition (Menge = Höchstwert) mit pzt = Geräte-Id. Führend ist die Anzahl; Preis, Beschaffung, Abschreibung
 *   pflegt die Kalkulation (das Prozesszeitentool kennt keine Preise). Aus den Einsatzstunden je Preisbaustein entsteht der Vorschlag
 *   für die Verteilung. Liefert der Lagerplaner denselben Fahrzeugtyp (ffzTyp, sonst gleicher Name), bleibt es bei einem Eintrag
 *   (lp und pzt): Den Typ liefert der Lagerplaner, die Anzahl das Prozesszeitentool, Beschaffung und Preis pflegt die Kalkulation
 *   (Nr. 54). Bei mehreren Standorten mit demselben Typ bleibt die Anzahl je Standort beim Lagerplaner. Eine Übergabe ohne geraete (ältere Fassung) lässt Geräte aus
 *   einer früheren Übernahme unberührt; mit geraete entfallen die, die nicht mehr geliefert werden.
 * Fahrten (optional, Nr. 90): fahrten = [{ id, name, preisbaustein, fahrten: { Jahr }, kilometer: { Jahr } }] ersetzt P.fahrten;
 *   daraus rechnen Positionen mit Bezug kilometer (src/kilometer.js). Ohne den Block bleiben frühere Verbindungen unberührt.
 *
 * Lagerplaner: Eingabe ist die Datei „JSON für die Kalkulation“ (src/js/10b-kalk-uebergabe.js im Lagerplaner, Format lp-uebergabe):
 *   { flaechen: [{ id, name, m2, mieteM2Monat }], investitionen: [{ id, name, menge, einheit, preis, kategorie }],
 *     ffz: [{ id, typ, name, anzahl, beschaffung: 'kauf' | 'miete' | 'leasing', laufzeitMonate, preis? (Kauf), preisMonat? (Miete/Leasing) }],
 *     lager?: { stellplaetze, bestand (Höchstbestand), spitzenfaktorBestand? }, summeInvestition, hinweise }   preis/preisMonat sind Richtwerte, nur ohne eigenen Preis eingesetzt
 *   uebernimmLager(P, U, o) → { projekt, aenderungen, hinweise, zuordnung, konflikte }    P bleibt unverändert
 *     o.zuordnung = { Kennung im Lagerplaner: Kennung in der Kalkulation }   bestehende Einträge verknüpfen
 *   Fläche → Monatsposition Miete: Menge = m², Preis je Monat = Miete je m² (führend nur, wenn der Lagerplaner eine Miete nennt).
 *   Stückliste → Investitionen mit Menge und Stückpreis (führend); Zuschläge (Montage, Rückbau, Preissteigerung,
 *   Projektnebenkosten) als eigene Investitionen. Abschreibung neuer Investitionen über die ganze Laufzeit, mit Zinsen.
 *   Flurförderzeuge: Kauf → Investition, Miete und Leasing → Leasingposition (Betrieb); führend ist die Anzahl, den Preis pflegt
 *   die Kalkulation. Was nur die Kalkulation kennt, bleibt: Name, Kategorie, Abschreibung, Restwert, Zinsen, Inflation, Vorlauf.
 *   Einträge, die der Lagerplaner nicht mehr liefert, werden entfernt; Einträge ohne Verknüpfung bleiben unberührt.
 *   Standorte (projekt.standort = { id, name }, je Standort eine Planungsdatei): Kennungen gelten je Standort (lp = 'id/Kennung',
 *     lpStandort = id), neue Einträge heißen „Standort · Name“; eine Übergabe ersetzt nur die Einträge ihres Standorts. Die
 *     Lagerbasis (Stellplätze, Bestand) addiert sich über die Standorte (quellen.lagerplaner.standorte). Einträge einer
 *     früheren Übergabe ohne Standort gehören zum ersten Standort, der übergeben wird.
 */
(function (root) {
  'use strict';
  var K = root.PZKALK || (typeof require !== 'undefined' ? require('./kalk-kern.js') : null);
  var V = root.PZKALKV || (typeof require !== 'undefined' ? require('./varianten.js') : null);
  var LA = root.PZKALKLA || (typeof require !== 'undefined' ? require('./lager-auswahl.js') : null);
  // Prozesszeitentool: Formatversion 1 (mit Brutto-FTE, Arbeitszeit je Kopf, Schichtzuschlag) und 2 (ohne Tarif: Personenstunden und
  // Zeitstruktur, Brutto-FTE und Schichtzuschlag rechnet die Kalkulation; ENTSCHEIDUNGEN Abschnitt P). Lagerplaner: Formatversion 1.
  var QUELLE = 'prozesszeitentool', LP = 'lagerplaner', LS = 'leitstand', FORMAT_VERSION = 1, PZT_VERSION = 2;
  function abd() { return root.PZABD || (typeof require !== 'undefined' ? require('./pzt/abdeckung.js') : null); }
  // Probe: Gibt es in der Zeitstruktur überhaupt Stunden in Nacht, am Wochenende oder an Feiertagen?
  var PROBE = { name: 'Probe', nachtVon: 22, nachtBis: 6, kumulieren: 'hoechster', saetze: { nacht: 1, samstag: 1, sonntag: 1, feiertag: 1 } };

  function ok(v) { return typeof v === 'number' && isFinite(v); }
  function copy(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  function slug(s) { return String(s).toLowerCase().replace(/[äöüß]/g, function (c) { return { 'ä': 'ae', 'ö': 'oe', 'ü': 'ue', 'ß': 'ss' }[c]; }).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function jahresreihe(m, jahre) { var o = {}, n = 0; jahre.forEach(function (y) { if (m && ok(m[y])) { o[y] = m[y]; n++; } }); return n ? o : null; }
  function wahl(map, z) { if (!map) return undefined; return map[z.funktionId] !== undefined ? map[z.funktionId] : map[z.kalkulation]; }
  function gleich(a, b) { return JSON.stringify(a === null ? undefined : a) === JSON.stringify(b === null ? undefined : b); }

  // ───────────── Abgleich ─────────────
  // e: Eintrag der Kalkulation, neu: { Feld: Wert des Werkzeugs } (undefined = liefert nichts), q: Protokoll { konflikte, hinweise }
  // Jahreswerte { 2027: x, … }: ein fehlendes Jahr gilt wie das Vorjahr; eine Zahl gilt für alle Jahre
  function istJahre(x) { return !!x && typeof x === 'object' && !Array.isArray(x) && Object.keys(x).length > 0 && Object.keys(x).every(function (k) { return /^\d{4}$/.test(k); }); }
  function jahrWert(m, j) {
    if (!istJahre(m)) return m;
    var ks = Object.keys(m).map(Number).filter(function (k) { return k <= j; }).sort(function (a, b) { return a - b; });
    return ks.length ? m[ks[ks.length - 1]] : undefined;
  }
  // Übersteuerte Jahresreihe je Jahr abgleichen: Jahre, die noch dem zuletzt Gelieferten entsprechen, folgen dem Werkzeug;
  // abweichende Jahre bleiben. → { wert, offen: Jahre, in denen das Werkzeug unter einer Übersteuerung etwas anderes liefert }
  function jahreAbgleichen(kalk, snap, nv) {
    var js = {}, wert = {}, offen = [], allesWerkzeug = true;
    [kalk, snap, nv].forEach(function (m) { if (istJahre(m)) Object.keys(m).forEach(function (k) { js[k] = 1; }); });
    Object.keys(js).map(Number).sort(function (a, b) { return a - b; }).forEach(function (j) {
      var c = jahrWert(kalk, j), s = jahrWert(snap, j), n = jahrWert(nv, j);
      if (gleich(c, s)) wert[j] = n;
      else { wert[j] = c; if (!gleich(n, s) && !gleich(n, c)) offen.push(j); }
      if (!gleich(wert[j], n)) allesWerkzeug = false;
      if (wert[j] === undefined) delete wert[j];
    });
    return { wert: allesWerkzeug ? nv : wert, offen: offen };
  }
  function abgleichen(e, neu, o, q) {
    var alt = e.abgleich && e.abgleich.werte, werte = {}, nimm = o.uebernehmen || [];
    Object.keys(neu).forEach(function (f) {
      var nv = neu[f] === null ? undefined : neu[f], snap = alt ? alt[f] : undefined;
      var ueber = !!alt && !gleich(e[f], snap) && !gleich(e[f], nv);   // liefert das Werkzeug jetzt den Wert der Kalkulation, ist die Übersteuerung erledigt
      if (ueber && o.uebersteuerung !== 'uebernehmen' && nimm.indexOf(e.id + '.' + f) < 0) {
        var offen = !gleich(nv, snap);
        if (offen && (istJahre(e[f]) || istJahre(snap) || istJahre(nv))) {
          var ja = jahreAbgleichen(e[f], snap, nv);
          if (gleich(ja.wert, nv)) { if (nv === undefined) delete e[f]; else e[f] = copy(nv); if (e.uebersteuert) delete e.uebersteuert[f]; }
          else e[f] = copy(ja.wert);
          offen = ja.offen.length > 0;
        }
        if (offen) {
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
  // Alle übersteuerten Werte: [{ liste, id, name, feld, wert, geliefert, begruendung, quelle }]; der Kalender als Liste „kalender“
  var FUEHREND = { personal: ['fteBrutto', 'fteNetto', 'stunden', 'schichtzuschlag', 'schichtzuschlagSteuerfrei'], capex: ['menge', 'preis'], positionen: ['menge', 'preisMonat'], preise: ['mengen'] };
  function quelleVon(e, l) { return l === 'preise' ? (e.ls ? LS : QUELLE) : e.pzt ? QUELLE : LP; }
  function uebersteuerungen(P) {
    var out = [];
    Object.keys(FUEHREND).forEach(function (l) {
      (P[l] || []).forEach(function (e) {
        var w = e.abgleich && e.abgleich.werte; if (!w) return;
        FUEHREND[l].forEach(function (f) {
          if (!(f in w) && e[f] === undefined) return;
          if (!(f in w) && !(e.pzt && l === 'personal')) return;   // Feld liefert das Werkzeug nicht: gehört der Kalkulation
          if (gleich(e[f], w[f])) return;
          out.push({ liste: l, id: e.id, name: e.name || e.id, feld: f, wert: copy(e[f]), geliefert: copy(w[f]), begruendung: (e.uebersteuert || {})[f] || '', quelle: quelleVon(e, l) });
        });
      });
    });
    var kal = P.kalender, wk = kal && kal.abgleich && kal.abgleich.werte;
    if (wk && 'kundenAT' in wk && !gleich(kal.kundenAT, wk.kundenAT))
      out.push({ liste: 'kalender', id: 'kalender', name: 'Kalender', feld: 'kundenAT', wert: copy(kal.kundenAT), geliefert: copy(wk.kundenAT), begruendung: (kal.uebersteuert || {}).kundenAT || '', quelle: QUELLE });
    return out;
  }
  function vermerke(N, quelle, o, extra) {
    if (!o.zeit && !o.datei && !extra) return;
    N.quellen = N.quellen || {};
    var v = {}; if (o.zeit) v.uebernommen = o.zeit; if (o.datei) v.datei = o.datei;
    Object.keys(extra || {}).forEach(function (k) { if (extra[k] !== undefined && extra[k] !== '') v[k] = extra[k]; });
    N.quellen[quelle] = v;
  }
  function freigabeAus(U) {
    var f = U && U.freigabe; if (!istObj(f) || typeof f.zeit !== 'string' || isNaN(Date.parse(f.zeit))) return undefined;
    var out = { zeit: f.zeit }; if (typeof f.von === 'string' && f.von) out.von = f.von;
    return out;
  }
  // Stand einer Übergabe gegenüber der letzten Übernahme (für die Projektmappe):
  // 'neu' = noch nicht übernommen oder jünger, 'uebernommen' = dieselbe Freigabe, 'aelter', 'unklar' = ohne Zeitangabe abgelegt.
  // Lagerplaner mit Standorten: verglichen wird mit der Übernahme desselben Standorts.
  // 'verzicht' = bewusst nicht übernommen, mit Grund vermerkt (Nr. 107).
  function standVermerkt(P, U) {
    var s = standZu(P, U), art = erkenne(U);
    return s === 'neu' && art && P && LA.verzicht(P, U, art) ? 'verzicht' : s;
  }
  // Vermerk der letzten Übernahme zu dieser Übergabe, beim Lagerplaner der desselben Standorts; null = noch keine
  function vermerkZu(P, U) {
    var art = erkenne(U), Q = art && P && istObj(P.quellen) ? P.quellen[art] : null; if (!istObj(Q)) return null;
    if (art !== LP || !istObj(Q.standorte)) return Q;
    var so = istObj(U.projekt) && istObj(U.projekt.standort) ? U.projekt.standort.id : null;
    return !so ? Q : istObj(Q.standorte[so]) ? Q.standorte[so] : null;
  }
  // Freigabezeit der übernommenen Fassung (ISO), ohne Freigabe ihre Erstellung
  function zeitZu(P, U) { var Q = vermerkZu(P, U), f = Q && freigabeAus(Q); return (f && f.zeit) || (Q && Q.erstellt) || ''; }
  function standZu(P, U) {
    var Q = vermerkZu(P, U); if (!Q) return 'neu';
    var fu = freigabeAus(U), fq = freigabeAus(Q), a = fu && fu.zeit, b = fq && fq.zeit;
    if (!a && !b && typeof U.erstellt === 'string' && typeof Q.erstellt === 'string') { a = U.erstellt; b = Q.erstellt; }
    if (a && !b) b = Q.uebernommen;   // freigegeben nach der letzten Übernahme einer Datei ohne Freigabe?
    var ta = Date.parse(a), tb = Date.parse(b);
    if (!isFinite(ta) || !isFinite(tb)) return 'unklar';
    return ta === tb ? 'uebernommen' : ta > tb ? 'neu' : 'aelter';
  }
  function nutzungAus(U) {
    var n = U && U.projekt && U.projekt.nutzung;
    if (!n || typeof n !== 'object' || typeof n.id !== 'string' || !n.id) return null;
    var out = { id: n.id, name: typeof n.name === 'string' && n.name ? n.name : n.id };
    var ab = Array.isArray(n.abweichungen) ? n.abweichungen.filter(function (t) { return typeof t === 'string' && t; }).slice(0, 20) : [];
    if (ab.length) out.abweichungen = ab;
    return out;
  }
  // Machbarkeit der Lagerplanung (optional): fehlt sie (ältere Datei), ist sie unbekannt; Gründe als Text, Plätze als Zahlen
  function plaetzeAus(p) {
    if (!istObj(p)) return undefined;
    var o = {}; ['benoetigt', 'vorhanden', 'fehlend'].forEach(function (f) { if (ok(p[f]) && p[f] >= 0) o[f] = p[f]; });
    return Object.keys(o).length ? o : undefined;
  }
  function machbarkeitAus(U) {
    var m = U && U.machbarkeit; if (!istObj(m) || typeof m.machbar !== 'boolean') return undefined;
    var o = { machbar: m.machbar }, p = istObj(m.plaetze) ? { regal: plaetzeAus(m.plaetze.regal), block: plaetzeAus(m.plaetze.block) } : {};
    var g = (Array.isArray(m.gruende) ? m.gruende : []).map(function (x) { return istObj(x) ? x.text : x; }).filter(function (t) { return typeof t === 'string' && t; }).slice(0, 20);
    if (g.length) o.gruende = g;
    Object.keys(p).forEach(function (k) { if (p[k] === undefined) delete p[k]; });
    if (Object.keys(p).length) o.plaetze = p;
    return o;
  }
  // „nicht machbar“ in einem Satz: fehlende Plätze, dann die Gründe
  function machbarkeitText(m) {
    if (!m || m.machbar) return '';
    var p = m.plaetze || {}, t = [['regal', 'Regal'], ['block', 'Block']].filter(function (x) { return p[x[0]] && p[x[0]].fehlend > 0; })
      .map(function (x) { var q = p[x[0]]; return x[1] + ': ' + q.fehlend + ' von ' + q.benoetigt + ' Plätzen fehlen'; });
    return t.concat(m.gruende || []).join('; ') || 'ohne Angabe von Gründen';
  }
  // Fehlende Angaben (optional): investitionenFehlen = ohne machbares Layout keine Stückliste, ffz[].anzahlFehlt = nicht eingetragen.
  // Die Zahlen stehen dann auf 0; eine 0 ohne Kennzeichen ist eine Angabe („wird nicht gebraucht“).
  function fehltAus(U) {
    var f = {}, L = (U.ffz || []).filter(function (x) { return x.anzahlFehlt === true && !(x.anzahl > 0); }).map(function (x) { return x.name || x.id; });
    if (U.investitionenFehlen === true) f.investitionen = true;
    if (L.length) f.ffz = L;
    return Object.keys(f).length ? f : undefined;
  }
  function vomStandort(e, stId) { return !!e.lp && (e.lpStandort || '') === stId; }
  function istFfzEintrag(e) { return /(?:^|\/)ffz-/.test(e.lp || ''); }
  // Eintrag, über den die Übergabe nichts aussagt: Er bleibt mit seinem bisherigen Wert, statt als entfallen zu gelten
  function angabeFehlt(U, liste, e, schluessel) {
    if (istFfzEintrag(e)) return (U.ffz || []).some(function (f) { return f.anzahlFehlt === true && !(f.anzahl > 0) && schluessel(f.id) === e.lp; });
    return liste === 'capex' && U.investitionenFehlen === true;
  }
  function lagerHinweise(U, hinweise) {
    var m = machbarkeitAus(U), h = (U.hinweise || []).slice(0, 50);
    if (m && !m.machbar) hinweise.push('Lagerplanung nicht machbar, alle Werte vorläufig: ' + machbarkeitText(m));
    h.forEach(function (t) { hinweise.push('Lagerplaner: ' + t); });
    return { machbarkeit: m, hinweise: h.length ? h : undefined };
  }
  function erkenne(x) {
    if (!x || typeof x !== 'object') return null;
    if (x.format === 'pzt-uebergabe' || (!x.format && Array.isArray(x.zeilen) && Array.isArray(x.jahre))) return QUELLE;
    if (x.format === 'lp-uebergabe' || (!x.format && (Array.isArray(x.flaechen) || Array.isArray(x.investitionen)))) return LP;
    if (x.format === 'ls-vorgaben') return LS;
    return null;
  }

  // Beschädigte oder von Hand bearbeitete Übergabe: Aufbau prüfen, Unlesbares übergehen und benennen (_lesehinweise).
  // Listen ohne Liste, Einträge ohne Kennung oder doppelt, Texte ohne Text, Zahlen ohne Zahl, Jahre ohne Jahr.
  // Gibt eine Kopie zurück; ein zweiter Aufruf ändert nichts mehr (idempotent).
  var JAHR_RE = /^\d{4}$/, DATUM_RE = /^\d{4}-\d{2}-\d{2}$/;
  var PZT_TEXT = ['funktionId', 'funktion', 'kalkulation', 'schichtmodell', 'land', 'lohngruppe'];
  var AZ_FELDER = ['soll', 'anwesenheit', 'stundenTag', 'werktage', 'tageWoche', 'urlaub', 'krank', 'schulung', 'freistellung', 'feiertage', 'pauschal', 'sollZeitraum', 'anwesenheitZeitraum'];
  // Pausenregelung der Planung (ab Prozesszeitentool 2.18): Regel, Minuten je Schicht und Arbeitszeit je Schicht ohne Pause. Unlesbare Angaben entfallen.
  var PAUSENREGELN = ['gemeinsam', 'versetzt'];
  function bereinigePause(U, merke) {
    if (U.pause === undefined) return;
    var p = U.pause, out = {};
    if (!istObj(p)) { merke('„pause“ ohne Angaben übergangen'); delete U.pause; return; }
    if (PAUSENREGELN.indexOf(p.regel) >= 0) out.regel = p.regel; else if (p.regel !== undefined && p.regel !== null) merke('pause.regel: unbekannte Pausenregelung übergangen');
    if (ok(p.minutenJeSchicht) && p.minutenJeSchicht >= 0) out.minutenJeSchicht = p.minutenJeSchicht; else if (p.minutenJeSchicht !== undefined && p.minutenJeSchicht !== null) merke('pause.minutenJeSchicht: keine Zahl ab 0, übergangen');
    if (ok(p.schichtzeit) && p.schichtzeit > 0) out.schichtzeit = p.schichtzeit; else if (p.schichtzeit !== undefined && p.schichtzeit !== null) merke('pause.schichtzeit: keine Zahl über 0, übergangen');
    if (Object.keys(out).length) U.pause = out; else delete U.pause;
  }
  // Pausenstunden einer Zeile fest aus der Übergabe (wie die Arbeitszeit je Kopf): nur Jahre mit Pause; ohne Pause entfällt das Feld
  function pauseAus(f, z, jahre) {
    var r = {}; jahre.forEach(function (y) { var v = (z.pausenStunden || {})[y]; if (ok(v) && v > 0) r[y] = v; });
    if (Object.keys(r).length) f.pausenStunden = r; else delete f.pausenStunden;
  }
  // Stunden der Mindestbesetzung (Nr. 93): fehlen sie, kennt die Übergabe sie nicht oder es gibt keine
  function mindestAus(f, z, jahre) {
    var r = {}; jahre.forEach(function (y) { var v = (z.mindestbesetzungStunden || {})[y]; if (ok(v) && v > 0) r[y] = v; });
    if (Object.keys(r).length) f.mindestbesetzungStunden = r; else delete f.mindestbesetzungStunden;
  }
  // Personenstunden je Bereich (Nr. 105); neben den Personenstunden der Zeile benannt und übergangen. Bei einem Bereich genügt sein Name
  function bereichStundenLesen(z, merke, glatt) {
    var alle = z.bereichStunden, aus = {}; delete z.bereichStunden; if (alle === undefined) return;
    if (!istObj(alle)) { merke('zeilen ' + z.id + '.bereichStunden: keine Jahreswerte, übergangen'); return; }
    Object.keys(alle).forEach(function (y) {
      var o = {}, s = 0, h = (z.abdeckungsStunden || {})[y];
      if (JAHR_RE.test(y) && istObj(alle[y])) Object.keys(alle[y]).forEach(function (b) { var v = alle[y][b]; if (eigenerName(b) && ok(v) && v > 0) { o[b] = glatt(v); s += v; } });
      if (!(s > 0)) return;
      if (ok(h) && Math.abs(s - h) > 0.001 * Math.max(100, h)) { merke('zeilen ' + z.id + '.bereichStunden ' + y + ': Summe ' + Math.round(s) + ' h statt ' + Math.round(h) + ' h, übergangen'); return; }
      aus[y] = o;
    });
    if (Object.keys(aus).length) z.bereichStunden = aus;
  }
  function eigenerName(b) { return b !== '__proto__' && b !== 'constructor' && b !== 'prototype'; }
  function bereicheAus(f, z, jahre) {
    var r = {}; f.bereiche = (z.bereiche || []).slice();
    jahre.forEach(function (y) { if (z.bereichStunden && z.bereichStunden[y]) r[y] = copy(z.bereichStunden[y]); });
    if (Object.keys(r).length) f.bereichStunden = r; else delete f.bereichStunden;
  }
  // Stunden je Zeitart lesen: nur bekannte Zeitarten mit Werten über 0; eine Summe neben den Personenstunden wird benannt und übergangen
  var ZEITARTEN = ['werktag', 'werktagNacht', 'samstag', 'samstagNacht', 'sonntag', 'sonntagNacht', 'feiertag', 'feiertagNacht'];
  function zeitartenLesen(z, merke, glatt) {
    var alle = z.zeitarten, aus = {}; delete z.zeitarten; if (alle === undefined) return;
    if (!istObj(alle)) { merke('zeilen ' + z.id + '.zeitarten: keine Jahreswerte, übergangen'); return; }
    Object.keys(alle).forEach(function (y) {
      var o = {}, s = 0, h = (z.abdeckungsStunden || {})[y];
      if (JAHR_RE.test(y) && istObj(alle[y])) ZEITARTEN.forEach(function (a) { var v = alle[y][a]; if (ok(v) && v > 0) { o[a] = glatt(v); s += v; } });
      if (!(s > 0)) return;
      if (ok(h) && Math.abs(s - h) > 0.001 * Math.max(1, h)) { merke('zeilen ' + z.id + '.zeitarten ' + y + ': Summe ' + Math.round(s) + ' h statt ' + Math.round(h) + ' h, übergangen'); return; }
      aus[y] = o;
    });
    if (Object.keys(aus).length) z.zeitarten = aus;
  }
  function zeitartenAus(f, z, jahre) {
    var r = {}; jahre.forEach(function (y) { if (z.zeitarten && z.zeitarten[y]) r[y] = copy(z.zeitarten[y]); });
    if (Object.keys(r).length) f.zeitarten = r; else delete f.zeitarten;
  }
  function pauseVermerk(U) {
    var o = U.pause ? { pause: copy(U.pause) } : {}, b = U.betrieb || {};
    // Land und Region der Feiertage in der Planung: Vorschlag für den Kalender der Kalkulation (Nr. 68)
    if (b.land) { o.betrieb = { land: b.land }; if (b.region) o.betrieb.region = b.region; }
    return o;
  }
  function stundenText(v) { return String(Math.round(v * 100) / 100).replace('.', ','); }
  // Hinweise zur Pause nach der Übernahme: Pausenstunden und ihre Behandlung in der Kalkulation; Stunden je Tag gegen die Arbeitszeit je Schicht
  function pausenHinweise(N, U, hinweise, mitStunden) {
    var art = (N.lohn || {}).pause, bezahlt = art === 'bezahlt' || art === 'bezahltOhneZuschlag', p = U.pause || {};
    var mit = (N.personal || []).filter(function (f) { return f.pzt && f.herkunft !== 'fremd' && f.pausenStunden; });
    if (mit.length) {
      var jahr = Object.keys(mit[0].pausenStunden).sort()[0], summe = mit.reduce(function (a, f) { return a + (f.pausenStunden[jahr] || 0); }, 0);
      hinweise.push('Pause: Das Prozesszeitentool plant' + (ok(p.minutenJeSchicht) ? ' ' + stundenText(p.minutenJeSchicht) + ' Minuten Pause je Schicht' : ' mit Pausen') + (p.regel ? ' (' + (p.regel === 'gemeinsam' ? 'gemeinsame Pause, die Arbeit ruht' : 'versetzte Pause, die Arbeit läuft weiter') + ')' : '') +
        '. Die Personenstunden sind Arbeitsstunden ohne Pause; daneben stehen ' + Math.round(summe).toLocaleString('de-DE') + ' Pausenstunden in ' + jahr + (mit.length === 1 ? ' für ' + mit[0].name : ' für ' + mit.length + ' Funktionen') + '. ' +
        (bezahlt ? 'Die Pause ist in der Kalkulation bezahlt' + (art === 'bezahltOhneZuschlag' ? ' (ohne Schichtzuschlag)' : ' (mit Schichtzuschlag)') + ': Die Pausenstunden zählen zur bezahlten Zeit, die Köpfe folgen den Arbeitsstunden'
          : 'Die Pause ist in der Kalkulation unbezahlt: Bezahlt werden die Arbeitsstunden. Regelt der Tarif eine bezahlte Pause, unter Kalender, Lohn & Schicht umstellen'));
    }
    // Die Köpfe rechnen aus Arbeitsstunden ÷ produktive Stunden je Kopf: Stunden je Tag der Kalkulation sind Arbeitszeit ohne Pause, wie im Prozesszeitentool
    var k = N.kalender || {}, tag = ok(k.stundenTag) ? k.stundenTag : 8;
    if (mitStunden && ok(p.schichtzeit) && Math.abs(tag - p.schichtzeit) > 0.005)
      hinweise.push('Stunden je Tag: Die Kalkulation rechnet je Anwesenheitstag mit ' + stundenText(tag) + ' h Arbeitszeit, das Prozesszeitentool plant ' + stundenText(p.schichtzeit) + ' h Arbeitszeit je Schicht (jeweils ohne Pause)' +
        '. Bei abweichenden Werten passen die Brutto-FTE nicht zur Planung; Stunden je Tag unter Kalender, Lohn & Schicht prüfen');
  }
  var PZT_REIHEN = ['koepfe', 'stunden', 'abdeckungsStunden', 'fteNetto', 'fteBrutto', 'zuschlagAnteil', 'zuschlagSteuerfreiAnteil', 'pausenStunden', 'anwesenheitsStunden', 'mindestbesetzungStunden'];
  var LP_LISTEN = { flaechen: { text: ['name'], zahl: ['m2', 'mieteM2Monat', 'nebenkostenM2Monat'] }, investitionen: { text: ['name', 'einheit', 'kategorie'], zahl: ['menge', 'preis'] },
    ffz: { text: ['name', 'typ', 'beschaffung'], zahl: ['anzahl', 'laufzeitMonate', 'preisMonat', 'preis'] } };
  function istObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  // Vorgaben des Leitstands: Mengen je Jahr ohne negative Werte, Option als Ja/Nein, Jahre als Liste
  function lsMengen(b, reihe, merke) {
    var m = reihe(b.mengen, 'preisbausteine ' + b.id) || {};
    Object.keys(m).forEach(function (j) { if (m[j] < 0) { delete m[j]; merke('preisbausteine ' + b.id + ': negative Menge übergangen'); } });
    if (Object.keys(m).length) b.mengen = m; else delete b.mengen;
  }
  function bereinigeLs(U, bausteine, reihe, merke) {
    bausteine.forEach(function (b) {
      lsMengen(b, reihe, merke);
      if (b.option !== undefined && typeof b.option !== 'boolean') { delete b.option; merke('preisbausteine: Feld „option“ ohne Ja/Nein übergangen'); }
    });
    var jahrOk = function (j) { return ok(j) || (typeof j === 'string' && JAHR_RE.test(j)); };
    if (U.jahre !== undefined && !(Array.isArray(U.jahre) && U.jahre.every(jahrOk))) { delete U.jahre; merke('„jahre“ ohne Jahresliste übergangen'); }
  }
  // Übergabe des Lagerplaners: Listen mit Kennung, Preisstand, Erstellzeit und die Lagerbasis
  function bereinigeLp(U, eintraege, merke, glatt) {
    Object.keys(LP_LISTEN).forEach(function (l) { eintraege(l, LP_LISTEN[l]); });
    if (U.preisstand !== undefined && !(istObj(U.preisstand) && (U.preisstand.datum === undefined || typeof U.preisstand.datum === 'string'))) { delete U.preisstand; merke('„preisstand“ ohne Aufbau übergangen'); }
    if (U.erstellt !== undefined && typeof U.erstellt !== 'string') { delete U.erstellt; merke('„erstellt“ ohne Text übergangen'); }
    if (U.lager !== undefined) {   // optional: Palettenplätze, Höchstbestand und Spitzenfaktor (Basis für einen Preisbaustein Lagerung)
      if (!istObj(U.lager)) { delete U.lager; merke('„lager“ ohne Aufbau übergangen'); }
      else ['stellplaetze', 'bestand'].forEach(function (f) { var v = U.lager[f]; if (v === undefined) return; if (!ok(v) || v < 0) { delete U.lager[f]; merke('lager.' + f + ' ohne Zahl übergangen'); } else U.lager[f] = glatt(v); });
      if (istObj(U.lager) && U.lager.spitzenfaktorBestand !== undefined && !(ok(U.lager.spitzenfaktorBestand) && U.lager.spitzenfaktorBestand >= 1)) { delete U.lager.spitzenfaktorBestand; merke('lager.spitzenfaktorBestand ohne Zahl ab 1 übergangen'); }
    }
  }
  // Lagerbasis (Nr. 89): bestand ist der Höchstbestand des Lagerplaners. Mit Spitzenfaktor steht der Mittelbestand als bestandMittel dabei;
  // ohne ihn ist der Mittelbestand nicht bekannt, das Feld fehlt dann.
  function lagerbasis(l) {
    if (!l || !(ok(l.stellplaetze) || ok(l.bestand))) return undefined;
    var b = { stellplaetze: l.stellplaetze, bestand: l.bestand };
    if (l.bestand > 0 && l.spitzenfaktorBestand > 1) b.bestandMittel = Math.round(l.bestand / l.spitzenfaktorBestand);
    return b;
  }
  function lagerSumme(L) {   // über alle Standorte; nennt ein Standort keinen Mittelbestand, zählt dort sein Bestand
    var s = { stellplaetze: 0, bestand: 0 }, mittel = 0, da = false;
    L.filter(Boolean).forEach(function (l) {
      s.stellplaetze += l.stellplaetze || 0; s.bestand += l.bestand || 0;
      da = da || l.bestandMittel > 0; mittel += l.bestandMittel || l.bestand || 0;
    });
    if (da) s.bestandMittel = mittel;
    return s.stellplaetze > 0 || s.bestand > 0 ? s : undefined;
  }
  function bereinige(U0, alsArt) {
    if (!istObj(U0)) return U0;
    var U = copy(U0), art = alsArt || erkenne(U), notiz = {}, vor = Array.isArray(U._lesehinweise) ? U._lesehinweise.filter(function (t) { return typeof t === 'string'; }) : [];
    function merke(t) { notiz[t] = (notiz[t] || 0) + 1; }
    function text(v) { return typeof v === 'string' ? v : ok(v) ? String(v) : undefined; }
    // Rechenreste der Werkzeuge (1,9999999999999964 statt 2) auf 12 gültige Stellen glätten: sonst gelten sie beim
    // Abgleich als geänderter Wert und erscheinen im Verlauf als Wechsel „2 → 2 ab 2028“
    function glatt(v) { return +v.toPrecision(12); }
    function kennung(x) { var t = text(x); return t && !/^(__proto__|constructor|prototype)$/.test(t) ? t : undefined; }
    function liste(name, wo) {
      var L = U[name];
      if (L === undefined || L === null) { delete U[name]; return []; }
      if (!Array.isArray(L)) { merke('„' + name + '“ ist keine Liste' + (wo ? ' (' + wo + ')' : '') + ' und wurde übergangen'); delete U[name]; return []; }
      return L;
    }
    function eintraege(name, felder) {
      var gesehen = {}, aus = [];
      liste(name).forEach(function (x) {
        if (!istObj(x)) { merke(name + ': Eintrag ohne Aufbau übergangen'); return; }
        var id = kennung(x.id); if (id === undefined) { merke(name + ': Eintrag ohne Kennung übergangen'); return; }
        if (gesehen[id]) { merke(name + ': Kennung ' + id + ' doppelt, der zweite Eintrag wurde übergangen'); return; }
        gesehen[id] = 1; x.id = id;
        // null = keine Angabe (wie fehlend); negative Mengen, Flächen, Preise und Laufzeiten gibt es nicht
        (felder.text || []).forEach(function (f) { if (x[f] === null) delete x[f]; if (x[f] === undefined) return; var t = text(x[f]); if (t === undefined) { delete x[f]; merke(name + ': Feld „' + f + '“ ohne Text übergangen'); } else x[f] = t; });
        (felder.zahl || []).forEach(function (f) {
          if (x[f] === null) delete x[f];
          if (x[f] === undefined) return;
          if (!ok(x[f])) { delete x[f]; merke(name + ': Feld „' + f + '“ ohne Zahl übergangen'); }
          else if (x[f] < 0) { delete x[f]; merke(name + ': Feld „' + f + '“ negativ, übergangen'); }
          else x[f] = glatt(x[f]);
        });
        aus.push(x);
      });
      if (U[name]) U[name] = aus;
      return aus;
    }
    function reihe(m, wo) {
      if (m === undefined) return undefined;
      if (!istObj(m)) { merke(wo + ': keine Jahreswerte, übergangen'); return undefined; }
      var o = {}, weg = 0;
      Object.keys(m).forEach(function (k) { if (JAHR_RE.test(k) && ok(m[k])) o[k] = glatt(m[k]); else if (m[k] !== null) weg++; });
      if (weg) merke(wo + ': Jahreswert ohne Jahr oder Zahl übergangen');
      return o;
    }
    // Stunden-Anteile je Jahr und Preisbaustein (Zeilen und Geräte)
    function anteileLesen(x, wo) {
      if (x.anteile === undefined) return;
      if (!istObj(x.anteile)) { merke(wo + '.anteile: keine Stunden-Anteile, übergangen'); delete x.anteile; return; }
      Object.keys(x.anteile).forEach(function (y) {
        var a = x.anteile[y];
        if (!JAHR_RE.test(y) || !istObj(a)) { delete x.anteile[y]; merke(wo + '.anteile: Jahr ohne Stunden-Anteile übergangen'); return; }
        Object.keys(a).forEach(function (pb) { if (!ok(a[pb]) || a[pb] < 0) { delete a[pb]; merke(wo + '.anteile: Anteil ohne Zahl übergangen'); } else a[pb] = glatt(a[pb]); });
      });
    }
    if (U.hinweise !== undefined) U.hinweise = liste('hinweise').filter(function (h) { return typeof h === 'string'; });
    if (U.projekt !== undefined && (art === QUELLE || art === LP)) {
      if (!istObj(U.projekt)) { merke('„projekt“ ohne Aufbau übergangen'); delete U.projekt; }
      else {
        ['sop', 'eop'].forEach(function (f) { var v = U.projekt[f]; if (v !== undefined && !(typeof v === 'string' && DATUM_RE.test(v) && !isNaN(Date.parse(v)))) { delete U.projekt[f]; merke('projekt.' + f + ': kein Datum (JJJJ-MM-TT), übergangen'); } });
        if (U.projekt.sop && U.projekt.eop && U.projekt.sop > U.projekt.eop) { delete U.projekt.sop; delete U.projekt.eop; merke('projekt: SOP nach EOP, Zeitraum übergangen'); }
        ['name', 'kunde'].forEach(function (f) { if (U.projekt[f] === null) delete U.projekt[f]; if (U.projekt[f] !== undefined) { var t = text(U.projekt[f]); if (t === undefined) { delete U.projekt[f]; merke('projekt.' + f + ' ohne Text übergangen'); } else U.projekt[f] = t; } });
        if (U.projekt.standort !== undefined) {   // Lagerplaner: Standort { id, name }, Kennung nur Kleinbuchstaben, Ziffern, Bindestrich
          var so = U.projekt.standort, sid = istObj(so) ? text(so.id) : undefined;
          if (art !== LP && text(so) !== undefined) U.projekt.standort = text(so);   // Prozesszeitentool: Standort des Angebots als Text
          else if (art !== LP || !sid || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(sid)) { delete U.projekt.standort; merke('projekt.standort ohne gültige Kennung übergangen'); }
          else U.projekt.standort = { id: sid, name: text(so.name) || sid };
        }
      }
    }
    if (U.freigabe !== undefined) {   // Freigabe in der Projektmappe (optional): Zeit und Kürzel der Person
      var fg = U.freigabe, fz = istObj(fg) ? text(fg.zeit) : undefined, fv = istObj(fg) && typeof fg.von === 'string' ? fg.von.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 8) : '';
      if (!fz || isNaN(Date.parse(fz))) delete U.freigabe; else { U.freigabe = { zeit: fz.slice(0, 40) }; if (fv) U.freigabe.von = fv; }
    }
    if (art === QUELLE) {
      if (U.jahre !== undefined) {
        var J = liste('jahre'), J2 = J.map(Number).filter(function (y) { return Math.floor(y) === y && y >= 1900 && y <= 2200; });
        if (J2.length < J.length) merke('jahre: Eintrag ohne Jahreszahl übergangen');
        if (U.jahre) U.jahre = J2;
      }
      if (U.arbeitstage !== undefined) { var at = reihe(U.arbeitstage, 'arbeitstage'); if (at) U.arbeitstage = at; else delete U.arbeitstage; }
      eintraege('pbs', { text: ['name', 'einheit'] }).forEach(function (p) { if (p.mengen !== undefined) { var m = reihe(p.mengen, 'pbs ' + p.id + '.mengen'); if (m && Object.keys(m).length) p.mengen = m; else delete p.mengen; } });
      eintraege('zeilen', { text: PZT_TEXT }).forEach(function (z) {
        PZT_REIHEN.forEach(function (f) { var r = reihe(z[f], 'zeilen ' + z.id + '.' + f); if (r) z[f] = r; else delete z[f]; });
        if (z.bereiche !== undefined) { var b = Array.isArray(z.bereiche) ? z.bereiche.map(text).filter(function (t) { return t !== undefined; }) : []; if (!Array.isArray(z.bereiche) || b.length < z.bereiche.length) merke('zeilen ' + z.id + '.bereiche: Eintrag ohne Text übergangen'); z.bereiche = b; }
        // Arbeitszeit und Ausfall je Kopf (Abschnitt N): je Jahr Zahlen ≥ 0; ohne Anwesenheit > 0 oder mit Anwesenheit über dem Soll entfällt das Jahr
        if (z.arbeitszeit !== undefined) {
          if (!istObj(z.arbeitszeit)) { merke('zeilen ' + z.id + '.arbeitszeit: keine Jahreswerte, übergangen'); delete z.arbeitszeit; }
          else {
            Object.keys(z.arbeitszeit).forEach(function (y) {
              var a = z.arbeitszeit[y], o = {};
              if (!JAHR_RE.test(y) || !istObj(a)) { delete z.arbeitszeit[y]; merke('zeilen ' + z.id + '.arbeitszeit: Jahr ohne Werte übergangen'); return; }
              AZ_FELDER.forEach(function (f) { if (ok(a[f]) && a[f] >= 0) o[f] = glatt(a[f]); });
              if (!(o.anwesenheit > 0) || !(o.soll >= o.anwesenheit)) { delete z.arbeitszeit[y]; merke('zeilen ' + z.id + '.arbeitszeit ' + y + ': Soll und Anwesenheit je Kopf fehlen oder passen nicht, übergangen'); return; }
              z.arbeitszeit[y] = o;
            });
            if (!Object.keys(z.arbeitszeit).length) delete z.arbeitszeit;
          }
        }
        // Zeitstruktur (Formatversion 2): je Jahr eine Liste { regime, land, region, bloecke: { Schichtblock: Personenstunden } }
        if (z.einsatz !== undefined) {
          if (!istObj(z.einsatz)) { merke('zeilen ' + z.id + '.einsatz: keine Jahreswerte, übergangen'); delete z.einsatz; }
          else {
            Object.keys(z.einsatz).forEach(function (y) {
              var L = z.einsatz[y], aus = [];
              if (!JAHR_RE.test(y) || !Array.isArray(L)) { delete z.einsatz[y]; merke('zeilen ' + z.id + '.einsatz: Jahr ohne Liste übergangen'); return; }
              L.forEach(function (e) {
                var rg = istObj(e) ? kennung(e.regime) : undefined, b = {};
                if (rg === undefined || !istObj(e.bloecke)) { merke('zeilen ' + z.id + '.einsatz: Eintrag ohne Betriebszeiten-Modell oder Schichtblöcke übergangen'); return; }
                Object.keys(e.bloecke).forEach(function (k) { if (ok(e.bloecke[k]) && e.bloecke[k] > 0 && kennung(k) !== undefined) b[k] = glatt(e.bloecke[k]); });
                if (Object.keys(b).length) aus.push({ regime: rg, land: text(e.land) || '', region: text(e.region) || '', bloecke: b });
              });
              if (aus.length) z.einsatz[y] = aus; else delete z.einsatz[y];
            });
            if (!Object.keys(z.einsatz).length) delete z.einsatz;
          }
        }
        zeitartenLesen(z, merke, glatt); bereichStundenLesen(z, merke, glatt);
        anteileLesen(z, 'zeilen ' + z.id);
      });
      // Geräte (optional, Prozesszeitentool 3): Anzahl und Einsatzstunden je Jahr, Anteile der Einsatzstunden je Preisbaustein
      eintraege('geraete', { text: ['name', 'ffzTyp'], zahl: ['verfuegbarkeit'] }).forEach(function (g) {
        ['anzahl', 'einsatzstunden'].forEach(function (f) {
          var r = reihe(g[f], 'geraete ' + g.id + '.' + f);
          if (r) { Object.keys(r).forEach(function (y) { if (r[y] < 0) { delete r[y]; merke('geraete ' + g.id + '.' + f + ': negativer Jahreswert übergangen'); } }); g[f] = r; } else delete g[f];
        });
        anteileLesen(g, 'geraete ' + g.id);
      });
      if (U.fahrten !== undefined) fahrtenLesen(eintraege('fahrten', { text: ['name', 'preisbaustein'], zahl: [] }), reihe, merke);
      if (U.mengenVariante !== undefined) { var mv = text(U.mengenVariante); if (mv === undefined || !mv) delete U.mengenVariante; else U.mengenVariante = mv.slice(0, 120); }
      bereinigePause(U, merke);
      // Betrieb (Formatversion 2): Betriebszeiten-Modelle wie im Prozesszeitentool, Land und Region der Feiertage, SOP und EOP
      if (U.betrieb !== undefined) {
        if (!istObj(U.betrieb) || !istObj(U.betrieb.regime)) { merke('„betrieb“ ohne Betriebszeiten-Modelle übergangen'); delete U.betrieb; }
        else {
          var B = { land: text(U.betrieb.land) || '', region: text(U.betrieb.region) || '', sop: null, eop: null, regime: {} };
          ['sop', 'eop'].forEach(function (f) { var v = U.betrieb[f]; if (typeof v === 'string' && DATUM_RE.test(v) && !isNaN(Date.parse(v))) B[f] = v; });
          Object.keys(U.betrieb.regime).forEach(function (k) { var r = U.betrieb.regime[k]; if (kennung(k) !== undefined && istObj(r) && istObj(r.tage)) B.regime[k] = r; else merke('betrieb: Betriebszeiten-Modell ohne Aufbau übergangen'); });
          U.betrieb = B;
        }
      }
    } else if (art === LS) {
      bereinigeLs(U, eintraege('preisbausteine', { text: ['name', 'einheit'] }), reihe, merke);
    } else if (art === LP) bereinigeLp(U, eintraege, merke, glatt);
    var neu = Object.keys(notiz).map(function (t) { return 'Übergabe teilweise unlesbar: ' + t + (notiz[t] > 1 ? ' (' + notiz[t] + '×)' : ''); });
    var alle = vor.concat(neu.filter(function (t) { return vor.indexOf(t) < 0; }));
    if (alle.length) U._lesehinweise = alle; else delete U._lesehinweise;
    return U;
  }

  // Neuere Formatversion: lesen, was bekannt ist, und darauf hinweisen
  function version(U, wer, hinweise, bis) {
    var v = Number(U.formatVersion); bis = bis || FORMAT_VERSION;
    if (v > bis) hinweise.push('Die Übergabe ' + wer + ' hat die Formatversion ' + v + ', dieses Kalkulationstool liest Version ' + bis + ': Neue Angaben werden nicht übernommen. Werte prüfen oder das Kalkulationstool aktualisieren.');
  }
  // Übergabe ohne übernehmbaren Inhalt (keine Funktion bzw. keine Fläche, Investition oder Fahrzeuganzahl)
  function leer(U) {
    U = bereinige(U);
    var art = erkenne(U);
    if (art === QUELLE) return !(U.zeilen || []).length;
    if (art === LS) return !(U.preisbausteine || []).length;
    if (art === LP) return !(U.flaechen || []).some(function (f) { return ok(f.m2) && f.m2 > 0; }) && !(U.investitionen || []).some(function (x) { return ok(x.menge) && x.menge > 0; }) && !(U.ffz || []).some(function (f) { return ok(f.anzahl) && f.anzahl > 0; });
    return true;
  }
  // ───── Fahrten und Kilometer je Verbindung (Block fahrten, Nr. 90) ─────
  function fahrtenLesen(L, reihe, merke) {
    L.forEach(function (l) {
      ['fahrten', 'kilometer'].forEach(function (f) {
        var r = reihe(l[f], 'fahrten ' + l.id + '.' + f) || {};
        Object.keys(r).forEach(function (y) { if (r[y] < 0) { delete r[y]; merke('fahrten ' + l.id + '.' + f + ': negativer Jahreswert übergangen'); } });
        l[f] = r;
      });
    });
  }
  // Ein geplantes Jahr ohne Fahrten zählt 0, sonst gälte dort der Wert des Vorjahres
  function fJahre(m, jahreU) {
    var o = {}; if (!K.KM.summe(m)) return o;
    jahreU.forEach(function (y) { o[y] = ok(m[y]) ? m[y] : 0; });
    return o;
  }
  // Positionen je Kilometer: Verteilung nachziehen, solange sie aus dem Prozesszeitentool stammt; entfallene Verbindung melden
  function fPositionen(N, hinweise) {
    (N.positionen || []).filter(function (x) { return x.bezug === 'kilometer'; }).forEach(function (x) {
      var m = K.KM.mangel(N, x), v = K.KM.verteilung(N, x), alt = N.verteilung[x.id];
      if (m) hinweise.push((x.name || x.id) + ': ' + m);
      if (v && (!alt || alt.quelle === QUELLE)) N.verteilung[x.id] = v;
    });
  }
  // Die Übergabe ersetzt alle Verbindungen; eine ältere ohne den Block lässt sie unberührt
  function uebernimmFahrten(N, U, pbMap, jahreU, hinweise) {
    if (!Array.isArray(U.fahrten)) return;
    var L = U.fahrten.map(function (l) {
      var e = { id: l.id, name: l.name || l.id };
      if (pbMap[l.preisbaustein]) e.preisbaustein = pbMap[l.preisbaustein];
      e.fahrten = fJahre(l.fahrten, jahreU); e.kilometer = fJahre(l.kilometer, jahreU);
      return e;
    });
    var ohne = L.filter(function (l) { return !K.KM.summe(l.kilometer); });
    if (ohne.length) hinweise.push('Verbindung ohne Strecke, keine Kilometer: ' + ohne.map(function (l) { return l.name; }).join(', '));
    if (!K.KM.linien(N).length && ohne.length < L.length) hinweise.push('Kilometer je Jahr übernommen: Diesel, Maut und ähnliche Positionen können je Kilometer rechnen');
    if (L.length) N.fahrten = L; else delete N.fahrten;
    fPositionen(N, hinweise);
  }

  // ───── Geräte aus dem Prozesszeitentool (Block geraete) ─────
  // Aufgabenteilung (Entscheidung Nr. 54): Die Anzahl führt das Prozesszeitentool, den Typ der Flurförderzeuge der Lagerplaner,
  // Beschaffung und Preis die Kalkulation. Liefert der Lagerplaner denselben Fahrzeugtyp, bleibt es bei einem Eintrag: Er trägt lp
  // und pzt, und seine Anzahl kommt aus dem Prozesszeitentool.
  var GLISTEN = ['capex', 'positionen'];
  function gNorm(t) { return String(t || '').trim().toLowerCase().replace(/\s+/g, ' '); }
  function zahlPos(v) { return ok(v) && v > 0; }
  function gMax(m) { var x = 0; if (ok(m)) return m; Object.keys(m || {}).forEach(function (y) { if (ok(m[y]) && m[y] > x) x = m[y]; }); return x; }
  function gAlle(N, fn) { GLISTEN.forEach(function (l) { (N[l] || []).forEach(function (x) { fn(x, l); }); }); }
  // Einträge des Lagerplaners für denselben Fahrzeugtyp: Kennung ffz-<Typ> (auch Standort/ffz-<Typ>), ohne ffzTyp der gleiche Name
  function gVomLagerplaner(N, g) {
    var out = [], n = gNorm(g.name);
    gAlle(N, function (x, l) {
      var m = x.lp ? /(?:^|\/)ffz-([^/]+)$/.exec(x.lp) : null; if (!m) return;
      var xn = gNorm(x.name), gleichName = !!n && (xn === n || xn.slice(-(n.length + 3)) === ' · ' + n);
      if (g.ffzTyp ? m[1] === g.ffzTyp : gleichName) out.push({ e: x, liste: l });
    });
    return out;
  }
  // Gerät des Prozesszeitentools mit demselben Fahrzeugtyp (ffzTyp, sonst gleicher Name), das noch zu keinem Eintrag des Lagerplaners gehört
  function gDesPzt(N, typ, nameRoh) {
    var r = null;
    gAlle(N, function (x, l) {
      if (r || !x.pzt || x.lp) return;
      if (x.ffzTyp ? x.ffzTyp === typ : String(x.name || '').trim().toLowerCase() === nameRoh) r = { e: x, liste: l };
    });
    return r;
  }
  // Bedarf eines Geräts: Anzahl je Jahr, Höchstwert, ob sie sich über die Jahre ändert
  function gBedarf(g, jahreU) {
    var anzJ = jahresreihe(g.anzahl, jahreU) || {}, werte = jahreU.map(function (y) { return anzJ[y]; }).filter(ok);
    return { jahre: anzJ, werte: werte, max: Math.round(gMax(anzJ)), konstant: werte.every(function (v) { return v === werte[0]; }) };
  }
  // Leasing: Anzahl je Jahr (ein Wert, wenn sie sich nicht ändert); Kauf: Höchstwert, weil gekaufte Geräte nicht je Jahr zurückgehen
  function gMenge(b, liste) { return liste === 'capex' || b.konstant ? b.max : b.jahre; }
  function gHoechstwert(c, e, liste, b) {
    if (liste === 'capex' && !b.konstant) c.hinweise.push((e.name || e.id) + ': Kauf mit dem Höchstwert ' + b.max + ' (Bedarf je Jahr ' + Math.min.apply(null, b.werte) + ' bis ' + b.max + ')');
  }
  // Einsatzstunden aller Geräte je Jahr (Nr. 104): Grundlage des Regiesatzes und der Positionen je Einsatzstunde
  function gStunden(c, e, g) { var h = jahresreihe(g.einsatzstunden, c.jahreU); if (h && Object.keys(h).some(function (y) { return h[y] > 0; })) e.einsatzstunden = h; else delete e.einsatzstunden; }
  // Der Lagerplaner liefert denselben Fahrzeugtyp an einem Standort: derselbe Eintrag, die Anzahl kommt aus dem Prozesszeitentool
  function gVerknuepfe(c, g, lp, b, info) {
    var e = lp.e, vorher = gMax(e.menge), erstmals = e.pzt !== g.id;
    if (erstmals && e.lpMenge === undefined) e.lpMenge = vorher;
    e.pzt = g.id; c.genutzt[e.id] = 1; c.lp[g.id] = 1;
    if (g.ffzTyp) e.ffzTyp = g.ffzTyp;
    abgleichen(e, { menge: gMenge(b, lp.liste) }, c.o, c.q);
    gStunden(c, e, g);
    info.wie = 'lagerplaner'; info.lpAnzahl = vorher; info.id = e.id; info.liste = lp.liste;
    if (erstmals && Math.round(vorher) !== b.max) c.hinweise.push((g.name || g.id) + ': Die Anzahl führt das Prozesszeitentool (bis zu ' + b.max + ' gleichzeitig, der Lagerplaner nannte ' + (Math.round(vorher * 100) / 100) + '). Den Fahrzeugtyp liefert der Lagerplaner, Beschaffung und Preis pflegt die Kalkulation');
    gHoechstwert(c, e, lp.liste, b);
    c.verteile(e, g.anteile, g.einsatzstunden);
  }
  // Verknüpfung mit dem Prozesszeitentool lösen: Die Anzahl folgt wieder dem Lagerplaner
  function gLoese(c, e) {
    delete e.pzt; delete e.einsatzstunden;
    if (ok(e.lpMenge)) abgleichen(e, { menge: e.lpMenge }, c.o, c.q);
    delete e.lpMenge;
  }
  // Kommt ein zweiter Standort mit demselben Fahrzeugtyp dazu, gilt ab dann die Anzahl je Standort laut Lagerplaner, sonst zählte die
  // Gesamtzahl des Prozesszeitentools am ersten Standort und die des zweiten noch einmal obendrauf
  function gStandortDazu(c, ffz) {
    ffz.forEach(function (f) {
      var lps = f.typ ? gVomLagerplaner(c.N, { ffzTyp: f.typ }) : [], v = lps.filter(function (x) { return x.e.pzt; });
      if (lps.length < 2 || !v.length) return;
      v.forEach(function (x) { gLoese(c, x.e); });
      c.hinweise.push((f.name || f.id) + ': ' + lps.length + ' Standorte des Lagerplaners nennen diesen Fahrzeugtyp; die Anzahl je Standort folgt dem Lagerplaner');
    });
  }
  // Mehrere Standorte des Lagerplaners mit demselben Fahrzeugtyp: Die Anzahl je Standort lässt sich aus einer Prozessplanung nicht
  // aufteilen und bleibt beim Lagerplaner; gemeldet wird die Abweichung der Summe
  function gMehrereStandorte(c, g, lps, b, info) {
    var summe = 0;
    lps.forEach(function (x) { if (x.e.pzt === g.id) gLoese(c, x.e); summe += gMax(x.e.menge); c.verteile(x.e, g.anteile, g.einsatzstunden); });
    info.wie = 'lagerplaner'; info.lpAnzahl = summe; info.id = lps[0].e.id; info.standorte = lps.length; c.lp[g.id] = 1;
    if (Math.round(summe) !== b.max) c.hinweise.push((g.name || g.id) + ': Das Prozesszeitentool braucht bis zu ' + b.max + ' gleichzeitig, die ' + lps.length + ' Standorte des Lagerplaners nennen zusammen ' + (Math.round(summe * 100) / 100) + '. Bei mehreren Standorten bleibt die Anzahl je Standort beim Lagerplaner');
  }
  // Eigener Eintrag des Geräts: über pzt, sonst über die Zuordnung zu einem bestehenden Eintrag ohne Verknüpfung
  function gFinde(N, g, ziel) {
    var r = { e: null, wo: null, perZuordnung: false };
    gAlle(N, function (x, l) { if (!r.e && x.pzt === g.id && !x.lp) { r.e = x; r.wo = l; } });
    if (!r.e && ziel) gAlle(N, function (x, l) {
      if (!r.e && x.id === ziel && !x.lp && !x.pzt && (l === 'capex' || (x.block === 'opex' && x.art !== 'verbrauch'))) { r.e = x; r.wo = l; r.perZuordnung = true; }
    });
    return r;
  }
  function gNeuerEintrag(c, g, liste) {
    var N = c.N, id = 'pzt-geraet-' + slug(g.id), k = 2, name = g.name || g.id;
    while (['personal', 'overhead', 'capex', 'positionen', 'preise'].some(function (l) { return (N[l] || []).some(function (x) { return x.id === id; }); })) id = 'pzt-geraet-' + slug(g.id) + '-' + (k++);
    var e = liste === 'capex' ? { id: id, name: name, kategorie: 'FFZ & Fahrzeuge', vonJahr: c.jahreP[0], bisJahr: c.jahreP[c.jahreP.length - 1], zinsen: true } : { id: id, name: name, block: 'opex', art: 'leasing' };
    (N[liste] = N[liste] || []).push(e);
    return e;
  }
  // Beschaffung geändert: der Eintrag wechselt die Liste, die Kennung bleibt
  function gListeVerlassen(c, e, von, nach) {
    c.hinweise.push((e.name || e.id) + ': Beschaffung geändert, als ' + (nach === 'capex' ? 'Investition' : 'Leasingposition') + ' neu angelegt; Preis prüfen');
    c.N[von] = c.N[von].filter(function (x) { return x !== e; });
  }
  function gPreisHinweis(c, e, liste) {
    if (liste === 'capex') { if (!zahlPos(e.preis)) c.hinweise.push((e.name || e.id) + ': Kaufpreis je Gerät fehlt (den Preis pflegt die Kalkulation)'); }
    else if (!zahlPos(e.preisMonat)) c.hinweise.push((e.name || e.id) + ': Leasingrate oder Miete je Gerät und Monat fehlt (den Preis pflegt die Kalkulation)');
  }
  function gEigen(c, g, b, info) {
    var N = c.N, wahl = (c.o.geraete || {})[g.id], f = gFinde(N, g, (c.o.geraeteZuordnung || {})[g.id]), e = f.e;
    var liste = f.perZuordnung ? f.wo : wahl === 'kauf' ? 'capex' : wahl === 'leasing' ? 'positionen' : f.wo || 'positionen';
    if (e && f.wo !== liste) { gListeVerlassen(c, e, f.wo, liste); e = null; }
    var neu = !e; if (neu) e = gNeuerEintrag(c, g, liste);
    e.pzt = g.id; c.genutzt[e.id] = 1;
    if (g.ffzTyp) e.ffzTyp = g.ffzTyp; else delete e.ffzTyp;
    abgleichen(e, { menge: gMenge(b, liste) }, c.o, c.q);
    gStunden(c, e, g);
    gHoechstwert(c, e, liste, b);
    gPreisHinweis(c, e, liste);
    info.wie = neu ? 'neu' : f.perZuordnung ? 'zuordnung' : 'bestand'; info.liste = liste; info.id = e.id; info.neu = neu;
    if (!c.verteile(e, g.anteile, g.einsatzstunden) && !N.verteilung[e.id]) c.ohneVt.push(e.name || e.id);
  }
  // Geräte, die das Prozesszeitentool nicht mehr liefert. Ein Eintrag, der auch dem Lagerplaner gehört, bleibt und folgt wieder ihm
  function gAufraeumen(c) {
    GLISTEN.forEach(function (l) {
      if (!c.N[l]) return;
      c.N[l] = c.N[l].filter(function (e) {
        if (!e.pzt || c.genutzt[e.id]) return true;
        var name = e.name || e.id;
        if (e.lp) { gLoese(c, e); c.hinweise.push(name + ': kommt nicht mehr aus dem Prozesszeitentool; die Anzahl folgt wieder dem Lagerplaner'); return true; }
        c.hinweise.push(name + (c.lp[e.pzt] ? ': mit dem Eintrag des Lagerplaners für denselben Fahrzeugtyp zusammengeführt; der eigene Eintrag wurde entfernt' : c.aus[e.pzt] ? ': nicht übernommen und entfernt' : ': kommt nicht mehr aus dem Prozesszeitentool und wurde entfernt'));
        if (c.N.verteilung[e.id]) delete c.N.verteilung[e.id];
        return false;
      });
    });
  }
  // c = { N, U, o, q, hinweise, jahreP, jahreU, verteile }; Ergebnis: geraete (siehe Kopf der Datei)
  function uebernimmGeraete(c) {
    var geraete = [];
    c.genutzt = {}; c.lp = {}; c.aus = {}; c.ohneVt = [];
    if (!Array.isArray(c.U.geraete)) {
      var alt = 0; gAlle(c.N, function (e) { if (e.pzt) alt++; });
      if (alt) c.hinweise.push('Übergabe ohne Geräte (ältere Fassung des Prozesszeitentools): ' + alt + (alt === 1 ? ' Gerät' : ' Geräte') + ' aus einer früheren Übernahme ' + (alt === 1 ? 'bleibt' : 'bleiben') + ' unverändert');
      return geraete;
    }
    c.U.geraete.forEach(function (g) {
      var b = gBedarf(g, c.jahreU); if (!(b.max > 0)) return;   // Gerät ohne Bedarf
      var info = { geraet: g.id, name: g.name || g.id, anzahl: b.max }, lps = gVomLagerplaner(c.N, g).filter(function (x) { return !c.genutzt[x.e.id]; });   // ein Eintrag gehört zu einem Gerät
      if (g.ffzTyp) info.ffzTyp = g.ffzTyp;
      if (lps.length === 1) gVerknuepfe(c, g, lps[0], b, info);
      else if (lps.length > 1) gMehrereStandorte(c, g, lps, b, info);
      else if ((c.o.geraete || {})[g.id] === '-') { info.wie = 'aus'; c.aus[g.id] = 1; }
      else gEigen(c, g, b, info);
      geraete.push(info);
    });
    if (c.ohneVt.length) c.hinweise.push(c.ohneVt.join(', ') + ': ohne Verteilung; in der Verteilung den Preisbausteinen zuordnen');
    gAufraeumen(c);
    return geraete;
  }
  // Wechsel der Beschaffung im Lagerplaner: Verknüpfung mit dem Prozesszeitentool und dessen Anzahl gehen auf den neuen Eintrag über
  function gUebertrage(alt, e, liste) {
    if (!alt || !alt.pzt) return;
    e.pzt = alt.pzt; if (alt.ffzTyp) e.ffzTyp = alt.ffzTyp;
    e.menge = liste === 'capex' ? Math.round(gMax(alt.menge)) : copy(alt.menge);
    e.abgleich = { werte: { menge: copy(e.menge) } };
  }
  // Fahrzeug, dessen Anzahl das Prozesszeitentool führt: Abweichung zur Angabe des Lagerplaners als Hinweis
  function gAnzahlHinweis(e, anzahl, hinweise) {
    var m = Math.round(gMax(e.menge));
    if (e.pzt && Math.round(anzahl) !== m) hinweise.push((e.name || e.id) + ': Der Lagerplaner nennt ' + (Math.round(anzahl * 100) / 100) + ', die Anzahl führt das Prozesszeitentool (' + m + '). Im Lagerplaner die Übergabe des Prozesszeitentools übernehmen, damit beide Stände übereinstimmen');
  }

  // Dieselbe Funktion unter neuem Schichtmodell (z. B. eigener Betrieb je Standort): Die Zeilen-Id des Prozesszeitentools ändert sich,
  // die Funktion bleibt. Nur eindeutig (eine alte, eine neue Zeile) behält der Eintrag Lohngruppe, Zulagen und Verteilung.
  function umgezogen(personal, da, zeilen, z, zielId, hinweise) {
    if (zielId || !z.funktionId) return undefined;
    var vor = z.funktionId + '|', ids = {};
    zeilen.forEach(function (x) { ids[x.id] = 1; });
    var alt = personal.filter(function (x) { return x.pzt && !ids[x.pzt] && String(x.pzt).indexOf(vor) === 0; });
    var neue = zeilen.filter(function (x) { return x.funktionId === z.funktionId && !da[x.id]; });
    if (alt.length !== 1 || neue.length !== 1) return undefined;
    var f = alt[0], zusatz = ' (' + (f.schichtmodellName || '') + ')', name = f.name;
    if (f.schichtmodellName && name.slice(-zusatz.length) === zusatz) f.name = name.slice(0, -zusatz.length) + (z.schichtmodell ? ' (' + z.schichtmodell + ')' : '');
    hinweise.push(name + ': Schichtmodell im Prozesszeitentool geändert, jetzt ' + (z.schichtmodell || 'ohne Namen') + '; Lohngruppe und Zulagen bleiben');
    return f;
  }
  // Gewicht je Jahr für die Verteilung: Prozessstunden; fehlen sie in einem Jahr mit Anteilen, für alle Jahre die Personenstunden
  function jahresGewicht(anteile, stunden, ersatz, jahre) {
    var luecke = ersatz && jahre.some(function (y) { return anteile[y] && Object.keys(anteile[y]).length && !((stunden || {})[y] > 0) && ersatz[y] > 0; });
    var reihe = (luecke ? ersatz : stunden) || {}, g = {};
    jahre.forEach(function (y) { g[y] = ok(reihe[y]) ? reihe[y] : 0; });
    return g;
  }
  function anteileAus(h, summe) { var a = {}; Object.keys(h).forEach(function (pb) { a[pb] = h[pb] / summe; }); return a; }
  // Zuschlag in Jahren ohne Personenstunden (z. B. geschlossener Standort): 0 statt Wert des Vorjahrs
  function ohneStundenNull(reihe, z, jahre) {
    if (!reihe || typeof reihe !== 'object' || !z.abdeckungsStunden) return reihe;
    jahre.forEach(function (y) { if (z.abdeckungsStunden[y] === 0 && reihe[y] === undefined) reihe[y] = 0; });
    return reihe;
  }

  // Zuschlagswerk der Kalkulation; eines ohne Satz zählt wie keines, damit fehlende Zuschläge gemeldet werden
  function werkVon(P) {
    var w = P.zuschlagswerk; if (!istObj(w)) return null;
    var s = w.saetze || {}, da = Object.keys(s).some(function (k) { return s[k] > 0; }) || (Array.isArray(w.sonder) && w.sonder.some(function (x) { return x && x.satz > 0; }));
    return da ? w : null;
  }
  // Schichtzuschlag je Jahr aus der Zeitstruktur des Prozesszeitentools (einsatz = { Jahr: [...] }); fehler() bei unlesbarer Zeitstruktur
  function zuschlagAus(einsatz, betrieb, jahre, regel, fehler) {
    var sz = {}, sf = {}, sfAlle = true;
    jahre.forEach(function (y) {
      var r = null; try { r = abd().zuschlagAusEinsatz((einsatz || {})[y], betrieb, y, regel); } catch (e) { r = null; fehler(); }
      if (!r || !ok(r.anteil)) return;
      sz[y] = Math.round(r.anteil * 1e6) / 1e6; if (ok(r.steuerfreiAnteil)) sf[y] = Math.round(Math.min(r.steuerfreiAnteil, r.anteil) * 1e6) / 1e6; else sfAlle = false;
    });
    return Object.keys(sz).length ? { anteil: sz, steuerfrei: sfAlle && Object.keys(sf).length ? sf : null } : null;
  }
  // Zeitstruktur merken (Nr. 122): Ein später gewähltes oder geändertes Zuschlagswerk gilt damit auch für übernommene Funktionen
  function strukturVermerk(N, U, ids, jahre) {
    var e = {};
    U.zeilen.forEach(function (z) {
      if (!ids[z.id]) return;
      e[z.id] = {}; jahre.forEach(function (y) { if (z.einsatz[y]) e[z.id][y] = copy(z.einsatz[y]); });
    });
    return Object.keys(e).length ? { betrieb: copy(U.betrieb), einsatz: e, werk: JSON.stringify(werkVon(N)) } : undefined;
  }
  // Zuschlag der übernommenen Funktionen nachziehen, wenn sich das Zuschlagswerk seit der letzten Rechnung geändert hat. Werte von Hand
  // bleiben. P wird geändert; → Anzahl der Funktionen mit neuem Zuschlag
  function zuschlagNachziehen(P) {
    var Z = ((P.quellen || {})[QUELLE] || {}).zeitstruktur, werk = werkVon(P), stand = JSON.stringify(werk), n = 0;
    if (!Z || !istObj(Z.einsatz) || Z.werk === stand || !abd()) return 0;
    Z.werk = stand;
    (P.personal || []).forEach(function (f) {
      var e = f.pzt && Z.einsatz[f.pzt], w = f.abgleich && f.abgleich.werte; if (!e || !w) return;
      var neu = werk ? zuschlagAus(e, Z.betrieb, Object.keys(e), werk, function () {}) : null, vor = JSON.stringify(f.schichtzuschlag);
      zuschlagSetzen(f, w, 'schichtzuschlag', neu && neu.anteil); zuschlagSetzen(f, w, 'schichtzuschlagSteuerfrei', neu && neu.steuerfrei);
      if (JSON.stringify(f.schichtzuschlag) !== vor) n++;
    });
    return n;
  }
  function zuschlagSetzen(f, w, feld, reihe) {
    var hand = !gleich(f[feld], w[feld]), z = { abdeckungsStunden: w.stunden };
    var v = ohneStundenNull(reihe || undefined, z, istObj(w.stunden) ? Object.keys(w.stunden) : []);
    if (v) w[feld] = copy(v); else delete w[feld];
    if (hand) return;
    if (v) f[feld] = copy(v); else delete f[feld];
  }

  function uebernimm(P, U, o) {
    o = o || {};
    var N = copy(P), hinweise = [], zuordnung = [], konflikte = [], q = { konflikte: konflikte, hinweise: hinweise }, vtModus = o.verteilung || 'vorschlag';
    U = bereinige(U, QUELLE);
    if (!U || !Array.isArray(U.zeilen)) return { projekt: N, aenderungen: [], hinweise: ['Keine Übergabe des Prozesszeitentools (zeilen fehlen)'], zuordnung: [], konflikte: [], preisbausteine: [], geraete: [] };
    (U._lesehinweise || []).forEach(function (t) { hinweise.push(t); });
    anderesProjekt(N, U, hinweise);
    var jahreU = (U.jahre || []).map(Number);
    N.personal = N.personal || []; N.verteilung = N.verteilung || {};
    version(U, 'des Prozesszeitentools', hinweise, PZT_VERSION);
    (U.hinweise || []).forEach(function (h) { hinweise.push('Prozesszeitentool: ' + h); });

    // Jahre der Kalkulation ohne Werte aus dem Prozesszeitentool
    var Z = N.zeitraum || {}, jahreP = Z.sop && Z.eop ? K.zeitachse(Z.sop, Z.eop).jahre : jahreU;
    var fehlen = jahreP.filter(function (y) { return jahreU.indexOf(y) < 0; });
    var davor = fehlen.filter(function (y) { return y < jahreU[0]; }), danach = fehlen.filter(function (y) { return !(y < jahreU[0]); });
    if (davor.length) hinweise.push('Prozesszeitentool liefert keine Werte für ' + davor.join(', ') + ': vor dem ersten geplanten Jahr gilt 0');
    if (danach.length) hinweise.push('Prozesszeitentool liefert keine Werte für ' + danach.join(', ') + ': es gilt der Wert des Vorjahres');

    // Arbeitstage des Kunden (Kalender der Planung): Mittel über die Jahre der Kalkulation, im Abgleich wie die führenden Felder
    // Rumpfjahre (Projekt beginnt oder endet im Jahr) haben nur anteilige Arbeitstage: Sie gehen nicht ins Mittel, solange es volle
    // Jahre gibt; sonst werden sie auf ein volles Jahr hochgerechnet. Erkannt an SOP/EOP der Übergabe (projekt), ohne diese an einem
    // ersten oder letzten Jahr mit weniger als 90 % der meisten Arbeitstage.
    var AT = U.arbeitstage || {}, atJ = jahreP.filter(function (y) { return ok(AT[y]) && AT[y] > 0; });
    if (!atJ.length) atJ = Object.keys(AT).map(Number).filter(function (y) { return ok(AT[y]) && AT[y] > 0; });
    var pzAchse = U.projekt && U.projekt.sop && U.projekt.eop ? K.zeitachse(U.projekt.sop, U.projekt.eop) : null;
    if (pzAchse && Z.sop && Z.eop && (U.projekt.sop !== Z.sop || U.projekt.eop !== Z.eop))
      hinweise.push('Prozesszeitentool plant mit ' + U.projekt.sop + ' bis ' + U.projekt.eop + ', die Kalkulation mit ' + Z.sop + ' bis ' + Z.eop);
    var atMax = atJ.length ? Math.max.apply(null, atJ.map(function (y) { return AT[y]; })) : 0;
    var atRumpf = atJ.filter(function (y) {
      if (pzAchse) return pzAchse.monate[y] !== undefined && pzAchse.monate[y] < 11.5;
      return atJ.length > 1 && (y === jahreU[0] || y === jahreU[jahreU.length - 1]) && AT[y] < 0.9 * atMax;
    });
    var atVoll = atJ.filter(function (y) { return atRumpf.indexOf(y) < 0; });
    var atWert = function (y) { return atVoll.length || !pzAchse ? AT[y] : AT[y] * 12 / pzAchse.monate[y]; };
    if (atRumpf.length) hinweise.push('Arbeitstage des Kunden: Rumpfjahr ' + atRumpf.map(function (y) { return y + ' (' + AT[y] + ' Tage)'; }).join(', ') + (atVoll.length ? ' geht nicht ins Mittel ein' : ' auf ein volles Jahr hochgerechnet'));
    if (atVoll.length) atJ = atVoll;
    if (atJ.length) {
      var atM = Math.round(atJ.reduce(function (a, y) { return a + atWert(y); }, 0) / atJ.length * 100) / 100, kal = N.kalender = N.kalender || {};
      var e = { id: 'kalender', name: 'Kalender', kundenAT: kal.kundenAT, abgleich: kal.abgleich, uebersteuert: kal.uebersteuert };
      abgleichen(e, { kundenAT: atM }, o, q);
      ['kundenAT', 'abgleich', 'uebersteuert'].forEach(function (f) { if (e[f] === undefined) delete kal[f]; else kal[f] = e[f]; });
      var spanne = atJ.map(atWert);
      if (Math.max.apply(null, spanne) - Math.min.apply(null, spanne) > 0.5) hinweise.push('Arbeitstage des Kunden schwanken je Jahr (' + atJ.map(function (y) { return y + ': ' + Math.round(atWert(y) * 10) / 10; }).join(', ') + '); die Kalkulation rechnet mit dem Mittel ' + atM);
    }

    // Preisbausteine des Prozesszeitentools den Preisbausteinen der Kalkulation zuordnen (Kennung, sonst Name)
    var pbMap = {}, pbNamen = {}, pbListe = [], pbWahl = pbGemerkt(P, o.preisbausteine), pbNeu = [], pbVergeben = {};
    (U.pbs || []).forEach(function (p) {
      pbNamen[p.id] = p.name || p.id;
      var w = pbWahl[p.id], q = null, wie = null, L = N.preise || [];
      if (w === 'neu') {
        q = L.filter(function (x) { return x.id === p.id; })[0];
        if (!q) {
          var vergeben = {}, id = p.id, k = 2;
          L.concat(N.personal || [], N.capex || [], N.positionen || [], N.overhead || []).forEach(function (x) { vergeben[x.id] = 1; });
          while (vergeben[id]) { id = 'pzt-' + slug(p.id) + (k > 2 ? '-' + k : ''); k++; }
          q = { id: id, name: p.name || p.id }; if (p.einheit) q.einheit = p.einheit;   // Abrechnungseinheit (BME) aus dem Prozesszeitentool
          (N.preise = N.preise || []).push(q); pbNeu.push(q.name);
        }
        wie = 'neu';
      } else if (w && w !== '-') {
        q = L.filter(function (x) { return x.id === w; })[0]; wie = q ? 'zuordnung' : null;
      } else if (w !== '-') {
        q = L.filter(function (x) { return x.id === p.id; })[0];
        if (q) wie = 'kennung';
        else { q = gleicherName(L, p, pbVergeben); if (q) wie = 'name'; }
      }
      if (q) {
        pbMap[p.id] = q.id; pbVergeben[q.id] = 1;
        // Mengen je Jahr aus dem Prozesszeitentool (optional): führend wie die FTE, Übersteuerung bleibt erhalten
        pbMengen(q, p, jahreU, o, { konflikte: konflikte, hinweise: hinweise });
      }
      pbListe.push({ pzt: p.id, name: pbNamen[p.id], preis: q ? q.id : null, wie: wie });
    });
    if (pbNeu.length) hinweise.push((pbNeu.length === 1 ? 'Preisbaustein ' + pbNeu[0] : pbNeu.length + ' Preisbausteine') + ' aus dem Prozesszeitentool angelegt' + (pbNeu.length > 1 ? ' (' + pbNeu.join(', ') + ')' : '') + ': Mengen je Jahr und Abrechnungsart fehlen noch');
    var ohnePb = {};   // Preisbaustein des Prozesszeitentools ohne Gegenstück → Funktionen, deren Stunden unverteilt bleiben

    // Übergabe ohne Tarif (Formatversion 2): keine Brutto-FTE, keine Arbeitszeit je Kopf, kein Schichtzuschlag. Der Bedarf rechnet aus den
    // Personenstunden mit dem Kalender der Kalkulation, der Schichtzuschlag aus der Zeitstruktur mit dem Zuschlagswerk der Kalkulation.
    var ABD = abd(), werk = werkVon(N), ohneBruttoNamen = [], umgestellt = [], ohneWerk = [], zsFehler = [], mitStruktur = {};
    function zuschlagZ(z, regel) { return zuschlagAus(z.einsatz, U.betrieb, jahreU, regel, function () { if (zsFehler.indexOf(z.id) < 0) zsFehler.push(z.id); }); }
    // Vorschlag für die Verteilung aus den Stunden je Preisbaustein (Funktionen: Personenstunden, Geräte: Einsatzstunden).
    // → true, wenn der Eintrag danach eine Verteilung aus dem Prozesszeitentool hat
    // ersatzJ: Gewicht der Jahre, wenn der Eintrag Anteile, aber keine Prozessstunden hat (feste Stelle, Leitung mit „buchen auf“)
    function verteile(f, anteile, stundenJ, ersatzJ) {
      if (vtModus === 'keine' || !anteile || !Object.keys(anteile).length) return false;
      var alt = N.verteilung[f.id], gewicht = jahresGewicht(anteile, stundenJ, ersatzJ, jahreU);
      if (alt && alt.quelle !== QUELLE && vtModus !== 'ersetzen') { hinweise.push(f.name + ': Verteilung von Hand bleibt; der Vorschlag aus dem Prozesszeitentool wird nicht übernommen (Verteilung löschen, um ihn zu erhalten)'); return false; }
      var h = {}, hGes = 0, hOhne = 0, ohne = {};
      jahreU.forEach(function (y) {
        var a = anteile[y]; if (!a) return;
        Object.keys(a).forEach(function (p) {
          var stunden = a[p] * gewicht[y], ziel = pbMap[p];
          if (!ziel) { ohne[p] = 1; hOhne += stunden; return; }
          h[ziel] = (h[ziel] || 0) + stunden; hGes += stunden;
        });
      });
      Object.keys(ohne).forEach(function (p) { (ohnePb[p] = ohnePb[p] || []).push(f.name); });
      if (!(hGes > 0)) { verteilungAlt(N, f, hOhne); return false; }
      var tr = treiberAus(N, h, jahreU), mitMenge = !!tr;
      var v = { quelle: QUELLE };
      if (mitMenge && !(hOhne > 0)) v.treiber = tr;
      else v.anteile = anteileAus(h, hGes + hOhne);   // Stunden ohne Gegenstück bleiben unverteilt: Die Summe liegt dann unter 100 %
      if (!mitMenge) { hinweise.push(f.name + ': Preisbausteine ohne Mengen, Verteilung nach Stundenanteil statt Treiber'); }
      if (alt) ['mindest', 'stufe', 'korrektur', 'fix', 'begruendung'].forEach(function (k2) { if (alt[k2] !== undefined) v[k2] = alt[k2]; });
      N.verteilung[f.id] = v;
      return true;
    }
    var genutzt = {}, lgNeu = [], vorherDa = {};
    N.personal.forEach(function (x) { if (x.pzt) vorherDa[x.pzt] = 1; });
    U.zeilen.forEach(function (z) {
      if (!(z.fteBrutto && Object.keys(z.fteBrutto).some(function (y) { return ok(z.fteBrutto[y]) && z.fteBrutto[y] > 0; })) &&
          !(z.abdeckungsStunden && Object.keys(z.abdeckungsStunden).some(function (y) { return z.abdeckungsStunden[y] > 0; }))) return;
      var zielId = (o.zuordnung || {})[z.id], f = N.personal.filter(function (x) { return x.pzt === z.id || (zielId && x.id === zielId); })[0] || umgezogen(N.personal, vorherDa, U.zeilen, z, zielId, hinweise), neu = !f;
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
          if (lg === undefined && z.lohngruppe) lg = /^\d+$/.test(z.lohngruppe) ? +z.lohngruppe : z.lohngruppe;   // Vorschlag aus der Qualifikation im Prozesszeitentool
          if (lg !== undefined) {
            f.lg = lg;
            // Lohngruppe ohne Tarif: anlegen (0 €/h), damit sie unter Kalender & Lohn nur noch den Stundenlohn braucht
            N.lohn = N.lohn || {}; N.lohn.tarif = N.lohn.tarif || {};
            if (N.lohn.tarif[lg] === undefined) { N.lohn.tarif[lg] = 0; if (lgNeu.indexOf(String(lg)) < 0) lgNeu.push(String(lg)); }
          } else hinweise.push(f.name + ': Lohngruppe fehlt (neu aus dem Prozesszeitentool)');
        }
        N.personal.push(f);
      }
      genutzt[f.id] = 1;
      f.pzt = z.id; f.quelleFte = QUELLE;
      // Bedarf aus der Übernahme, solange nicht von Hand ein anderer Weg gewählt ist; Arbeitszeit und Ausfall je Kopf fest aus der Übergabe.
      // Ohne Brutto-FTE (Formatversion 2) rechnet der Bedarf aus den Personenstunden: Brutto = Stunden ÷ produktive Stunden je Kopf der Kalkulation.
      var ohneBrutto = !(z.fteBrutto && Object.keys(z.fteBrutto).some(function (y) { return ok(z.fteBrutto[y]) && z.fteBrutto[y] > 0; }));
      if (ohneBrutto) {
        ohneBruttoNamen.push(f.name);
        if (neu || !f.bedarf || f.bedarf === 'pzt') { if (!neu && f.bedarf === 'pzt') umgestellt.push(f.name); f.bedarf = 'stunden'; }
      } else if (neu || !f.bedarf) f.bedarf = 'pzt';
      var azU = {}; if (z.arbeitszeit) jahreU.forEach(function (y) { if (z.arbeitszeit[y]) azU[y] = copy(z.arbeitszeit[y]); });
      if (Object.keys(azU).length) f.arbeitszeit = azU; else delete f.arbeitszeit;
      f.funktionPzt = z.funktion; f.schichtmodellName = z.schichtmodell || ''; bereicheAus(f, z, jahreU);
      if (z.land) f.land = z.land;
      var szU = jahresreihe(z.zuschlagAnteil, jahreU) || undefined, sfU = jahresreihe(z.zuschlagSteuerfreiAnteil, jahreU) || undefined, ausStruktur = false;
      if (!szU && ohneBrutto && z.einsatz && U.betrieb && ABD && ABD.zuschlagAusEinsatz) {
        mitStruktur[z.id] = 1;
        var zw = werk ? zuschlagZ(z, werk) : null;
        if (zw) { szU = zw.anteil; sfU = zw.steuerfrei || undefined; ausStruktur = true; }
        else if (!werk) { var pr = zuschlagZ(z, PROBE); if (pr && Object.keys(pr.anteil).some(function (y) { return pr.anteil[y] > 0; })) ohneWerk.push(f.name); }
      }
      szU = ohneStundenNull(szU, z, jahreU); sfU = ohneStundenNull(sfU, z, jahreU);
      abgleichen(f, { fteBrutto: jahresreihe(z.fteBrutto, jahreU) || undefined, fteNetto: jahresreihe(z.fteNetto, jahreU) || undefined,
        stunden: jahresreihe(z.abdeckungsStunden, jahreU) || undefined, schichtzuschlag: szU, schichtzuschlagSteuerfrei: sfU }, o, q);
      pauseAus(f, z, jahreU); mindestAus(f, z, jahreU); zeitartenAus(f, z, jahreU);
      if (f.schichtzuschlag && f.schichtmodell) hinweise.push(f.name + ': Schichtzuschlag kommt ' + (ausStruktur ? 'aus der Zeitstruktur des Prozesszeitentools mit dem Zuschlagswerk der Kalkulation' : 'aus dem Prozesszeitentool') + ', das Schichtmodell der Kalkulation gilt nur noch im Excel-Modus');
      zuordnung.push({ zeile: z.id, personal: f.id, name: f.name, neu: neu });

      verteile(f, z.anteile, z.stunden, z.abdeckungsStunden);
    });

    if (ohneBruttoNamen.length) {
      hinweise.push('Übergabe ohne Tarif: ' + (ohneBruttoNamen.length === 1 ? ohneBruttoNamen[0] + ' rechnet' : ohneBruttoNamen.length + ' Funktionen rechnen') + ' den Bedarf aus den Personenstunden des Prozesszeitentools; Brutto-FTE = Stunden ÷ produktive Stunden je Kopf nach dem Kalender der Kalkulation (Urlaub, Krankheit, Feiertage unter Kalender, Lohn & Schicht)');
      if (umgestellt.length) hinweise.push('Bedarf von „Übernahme“ auf „Einsatzstunden“ umgestellt, weil die Übergabe keine Brutto-FTE mehr liefert: ' + umgestellt.join(', '));
      if (ohneWerk.length) hinweise.push('Kein Zuschlagswerk gewählt: Für ' + ohneWerk.join(', ') + ' liegen Stunden in Nacht, am Wochenende oder an Feiertagen vor, der Schichtzuschlag wird aber nicht berechnet. Zuschlagswerk unter Kalender, Lohn & Schicht wählen; der Zuschlag wird dann ergänzt');
      if (zsFehler.length) hinweise.push('Zeitstruktur der Übergabe nicht lesbar für ' + zsFehler.length + ' Zeilen: Schichtzuschlag dort nicht berechnet');
      var kl = String((N.kalender || {}).land || '').toUpperCase(), bl = String((U.betrieb || {}).land || '').toUpperCase(), kr = String((N.kalender || {}).region || ''), br = String((U.betrieb || {}).region || '');
      if (bl && kl && (bl !== kl || (br && kr && br !== kr))) hinweise.push('Feiertage: Das Prozesszeitentool plant mit ' + bl + (br ? '/' + br : '') + ', die Kalkulation mit ' + kl + (kr ? '/' + kr : '') + '. Die Personenstunden folgen dem Prozesszeitentool, die produktiven Stunden je Kopf der Kalkulation');
    }
    pausenHinweise(N, U, hinweise, ohneBruttoNamen.length > 0);
    if (lgNeu.length) hinweise.push((lgNeu.length === 1 ? 'Lohngruppe ' + lgNeu[0] : 'Lohngruppen ' + lgNeu.join(', ')) + ' im Tarif angelegt: Stundenlohn unter Kalender & Lohn eintragen');

    // ───── Geräte (optional): Anzahl je Jahr → Leasingposition oder Investition; Preis und Beschaffung pflegt die Kalkulation ─────
    var geraete = uebernimmGeraete({ N: N, U: U, o: o, q: q, hinweise: hinweise, jahreP: jahreP, jahreU: jahreU, verteile: verteile });
    uebernimmFahrten(N, U, pbMap, jahreU, hinweise);
    // Mengenvariante des Prozesszeitentools: vermerken, Wechsel als Hinweis
    var mvAlt = P.quellen && P.quellen[QUELLE] && P.quellen[QUELLE].mengenVariante;
    if (U.mengenVariante && mvAlt && mvAlt !== U.mengenVariante) hinweise.push('Mengenvariante im Prozesszeitentool geändert: ' + mvAlt + ' → ' + U.mengenVariante);
    else if (U.mengenVariante && !mvAlt) hinweise.push('Mengenvariante im Prozesszeitentool: ' + U.mengenVariante);
    Object.keys(ohnePb).forEach(function (p) {
      hinweise.push('Preisbaustein ' + pbNamen[p] + ' aus dem Prozesszeitentool fehlt in der Kalkulation; die Stunden von ' + ohnePb[p].join(', ') + ' bleiben dafür unverteilt');
    });

    // Einträge, die das Prozesszeitentool nicht mehr liefert
    N.personal = N.personal.filter(function (f) {
      if (!f.pzt || genutzt[f.id]) return true;
      hinweise.push(f.name + ': kommt nicht mehr aus dem Prozesszeitentool und wurde entfernt');
      if (N.verteilung[f.id]) delete N.verteilung[f.id];
      return false;
    });
    if (!P.verteilung && !Object.keys(N.verteilung).length) delete N.verteilung;
    var ex = pauseVermerk(U), fgU = freigabeAus(U); if (U.mengenVariante) ex.mengenVariante = U.mengenVariante; if (fgU) ex.freigabe = fgU;
    ex.zeitstruktur = strukturVermerk(N, U, mitStruktur, jahreU); if (!ex.zeitstruktur) delete ex.zeitstruktur;
    pbMerken(ex, pbListe);
    vermerke(N, QUELLE, o, Object.keys(ex).length ? ex : undefined);
    return { projekt: N, aenderungen: V.unterschiede(P, N), hinweise: hinweise, zuordnung: zuordnung, konflikte: konflikte, preisbausteine: pbListe, geraete: geraete };
  }

  // ───────────── Lagerplaner ─────────────
  // Beschaffung eines Geräts in der Kalkulation wechseln (Nr. 55): Kauf (capex) ↔ Leasing oder Miete (positionen). Kennung,
  // Verknüpfungen, Verteilung und Übersteuerungen bleiben; der Preis entfällt, weil er eine andere Größe ist (Stückpreis ↔ Monat).
  // P wird geändert. Ergebnis: { liste, eintrag } oder null, wenn die Kennung fehlt
  function wechsleBeschaffung(P, id) {
    var von = GLISTEN.filter(function (l) { return (P[l] || []).some(function (x) { return x.id === id; }); })[0];
    if (!von) return null;
    var alt = P[von].filter(function (x) { return x.id === id; })[0], nach = von === 'capex' ? 'positionen' : 'capex';
    var e = { id: alt.id }, zu = nach === 'capex' ? function (m) { return Math.round(gMax(m)); } : copy;
    ['name', 'lp', 'lpStandort', 'pzt', 'ffzTyp', 'los', 'einsatzstunden', 'uebersteuert'].forEach(function (f) { if (alt[f] !== undefined) e[f] = copy(alt[f]); });
    if (nach === 'capex') {
      var Z = P.zeitraum || {}, js = Z.sop && Z.eop ? K.zeitachse(Z.sop, Z.eop).jahre : [];
      e.kategorie = 'FFZ & Fahrzeuge'; e.vonJahr = js[0]; e.bisJahr = js[js.length - 1]; e.zinsen = true;
    } else { e.block = 'opex'; e.art = 'leasing'; }
    e.menge = zu(alt.menge === undefined ? 1 : alt.menge);
    if (alt.abgleich && alt.abgleich.werte) {
      e.abgleich = { werte: copy(alt.abgleich.werte) };
      if (e.abgleich.werte.menge !== undefined) e.abgleich.werte.menge = zu(e.abgleich.werte.menge);
      ['preis', 'preisMonat'].forEach(function (f) { delete e.abgleich.werte[f]; });
    }
    if (e.uebersteuert) { delete e.uebersteuert.preis; delete e.uebersteuert.preisMonat; if (!Object.keys(e.uebersteuert).length) delete e.uebersteuert; }
    P[von] = P[von].filter(function (x) { return x !== alt; });
    (P[nach] = P[nach] || []).push(e);
    return { liste: nach, eintrag: e };
  }

  // Beschaffung eines Fahrzeugs des Lagerplaners: Ein bestehender Eintrag behält seine Liste, die Beschaffung führt die Kalkulation
  // (Nr. 55); die Angabe des Lagerplaners gilt nur beim Anlegen. c = { N, o, st, hinweise }, key = Kennung mit Standort
  function ffzListe(c, f, key) {
    var ziel = (c.o.zuordnung || {})[key], vorschlag = (f.beschaffung || 'kauf') === 'kauf' ? 'capex' : 'positionen', wo = null;
    GLISTEN.forEach(function (l) { c.N[l].forEach(function (x) { if (!wo && (x.lp === key || (ziel && x.id === ziel))) wo = l; }); });
    if (!wo && f.typ) { var p = gDesPzt(c.N, f.typ, String(f.name || f.id).trim().toLowerCase()); if (p) wo = p.liste; }
    if (wo && wo !== vorschlag) c.hinweise.push((c.st ? c.st.name + ' · ' : '') + (f.name || f.id) + ': Der Lagerplaner nennt ' + (vorschlag === 'capex' ? 'Kauf' : f.beschaffung === 'miete' ? 'Miete' : 'Leasing') + ', die Beschaffung führt die Kalkulation (' + (wo === 'capex' ? 'Kauf' : 'Leasing oder Miete') + ')');
    return wo || vorschlag;
  }

  function uebernimmLager(P, U, o) {
    o = o || {};
    var N = copy(P), hinweise = [], zuordnung = [], konflikte = [], q = { konflikte: konflikte, hinweise: hinweise };
    U = bereinige(U, LP);
    if (!U || !(Array.isArray(U.flaechen) || Array.isArray(U.investitionen) || Array.isArray(U.ffz)))
      return { projekt: N, aenderungen: [], hinweise: ['Keine Übergabe des Lagerplaners (flaechen, investitionen, ffz fehlen)'], zuordnung: [], konflikte: [] };
    (U._lesehinweise || []).forEach(function (t) { hinweise.push(t); });
    anderesProjekt(N, U, hinweise);
    N.capex = N.capex || []; N.positionen = N.positionen || [];
    version(U, 'des Lagerplaners', hinweise);
    var mh = lagerHinweise(U, hinweise);
    var Z = N.zeitraum || {}, ach = Z.sop && Z.eop ? K.zeitachse(Z.sop, Z.eop) : null, jahre = ach ? ach.jahre : [];
    var laufzeit = ach ? ach.jahre.reduce(function (s, j) { return s + ach.monate[j]; }, 0) : 0;
    if (U.projekt && Z.sop && U.projekt.sop && (U.projekt.sop !== Z.sop || U.projekt.eop !== Z.eop))
      hinweise.push('Lagerplaner plant mit ' + U.projekt.sop + ' bis ' + U.projekt.eop + ', die Kalkulation mit ' + Z.sop + ' bis ' + Z.eop);
    var genutzt = {}, neuOhneVt = [], wechsel = {};
    // Standort: Kennungen je Standort; Einträge einer früheren Übergabe ohne Standort gehören zum ersten übergebenen Standort
    var st = U.projekt && U.projekt.standort || null, stId = st ? st.id : '';
    var vorQ = (P.quellen && P.quellen[LP]) || {}, vorSt = istObj(vorQ.standorte) ? vorQ.standorte : {};
    if (st && !Object.keys(vorSt).length) {
      var alt = 0;
      ['capex', 'positionen'].forEach(function (l) { N[l].forEach(function (e) { if (e.lp && !e.lpStandort) { e.lp = st.id + '/' + e.lp; e.lpStandort = st.id; alt++; } }); });
      if (alt) hinweise.push(alt + ' Einträge einer früheren Übergabe ohne Standort gehören jetzt zum Standort ' + st.name);
    }
    function schluessel(id) { return st ? st.id + '/' + id : id; }
    var AW = LA.auswahl({ N: N, U: U, o: o, stId: stId, key: schluessel, name: function (t) { return st ? st.name + ' · ' + t : t; }, hinweise: hinweise }); U = AW.U;
    // liste: 'capex' | 'positionen'; vorlage: neuer Eintrag ohne führende Felder; fuehrend: { Feld: Wert }
    // typ (nur Flurförderzeuge): Ein Gerät gleichen Typs aus dem Prozesszeitentool (pzt, ffzTyp oder gleicher Name) wird derselbe
    // Eintrag, statt doppelt zu zählen. Der Lagerplaner liefert den Typ und einen Vorschlag für die Beschaffung; die Anzahl führt
    // das Prozesszeitentool, solange der Eintrag pzt trägt
    function eintrag(lpId, liste, vorlage, fuehrend, typ) {
      lpId = schluessel(lpId);
      var nameRoh = String(vorlage.name || '').trim().toLowerCase();
      if (st && vorlage.name) vorlage.name = st.name + ' · ' + vorlage.name;
      var ziel = (o.zuordnung || {})[lpId], e = null, wo = null;
      ['capex', 'positionen'].forEach(function (l) { N[l].forEach(function (x) { if (!e && (x.lp === lpId || (ziel && x.id === ziel))) { e = x; wo = l; } }); });
      var ausPzt = !e && typ ? gDesPzt(N, typ, nameRoh) : null, vorgaenger = null;
      if (ausPzt) {   // Gerät des Prozesszeitentools: derselbe Eintrag, kein zweiter; die Anzahl bleibt beim Prozesszeitentool
        e = ausPzt.e; wo = ausPzt.liste;
        hinweise.push((e.name || e.id) + ': Gerät aus dem Prozesszeitentool mit dem Fahrzeugtyp des Lagerplaners verbunden; die Anzahl führt weiter das Prozesszeitentool');
      }
      if (e && wo !== liste) {   // z. B. Kauf statt Leasing: der Eintrag wechselt die Liste
        wechsel[lpId] = hinweise.length;
        hinweise.push((e.name || e.id) + ': Beschaffung geändert, als ' + (liste === 'capex' ? 'Investition' : 'Leasingposition') + ' neu angelegt; Preis prüfen');
        N[wo] = N[wo].filter(function (x) { return x !== e; }); delete (N.verteilung || {})[e.id]; vorgaenger = e; e = null;
      }
      var neu = !e;
      if (neu) {
        var id = 'lp-' + slug(lpId), k = 2;
        while (['personal', 'overhead', 'capex', 'positionen'].some(function (l) { return (N[l] || []).some(function (x) { return x.id === id; }); })) id = 'lp-' + slug(lpId) + '-' + (k++);
        e = { id: id }; Object.keys(vorlage).forEach(function (f) { if (vorlage[f] !== undefined) e[f] = vorlage[f]; });
        N[liste].push(e); neuOhneVt.push(e);
        gUebertrage(vorgaenger, e, liste);
      }
      e.lp = lpId; genutzt[e.id] = 1;
      if (st) e.lpStandort = st.id; else delete e.lpStandort;
      if (typ && e.pzt) e.lpMenge = fuehrend.menge;
      else abgleichen(e, fuehrend, o, q);   // die Anzahl eines Fahrzeugs führt das Prozesszeitentool, sobald es das Gerät liefert (Nr. 54)
      zuordnung.push({ lp: lpId, liste: liste, id: e.id, name: e.name || e.id, neu: neu });
      return e;
    }
    function zahlOk(v) { return ok(v) && v > 0; }
    // Preis fehlt: nach einem Wechsel der Beschaffung ein gemeinsamer Hinweis
    function fehlt(e, text) {
      if (wechsel[e.lp] !== undefined) hinweise[wechsel[e.lp]] = (e.name || e.id) + ': Beschaffung geändert, als ' + (N.capex.indexOf(e) >= 0 ? 'Investition' : 'Leasingposition') + ' neu angelegt; ' + text;
      else hinweise.push((e.name || e.id) + ': ' + text);
    }
    var nkFehlt = [];
    (U.flaechen || []).forEach(function (fl) {
      if (!zahlOk(fl.m2)) return;
      var f = { menge: fl.m2 };
      if (zahlOk(fl.mieteM2Monat)) f.preisMonat = fl.mieteM2Monat;
      var e = eintrag(fl.id, 'positionen', { name: fl.name || fl.id, block: 'miete' }, f);
      if (!zahlOk(e.preisMonat)) hinweise.push((e.name || e.id) + ': Miete je m² und Monat fehlt (im Lagerplaner oder hier pflegen)');
      // Nebenkosten der Fläche (optional) als eigene Position: Betriebskosten, Grundsteuer, Versicherung
      if (zahlOk(fl.nebenkostenM2Monat)) eintrag(fl.id + '-nk', 'positionen', { name: (fl.name || fl.id) + ' Nebenkosten', block: 'miete' }, { menge: fl.m2, preisMonat: fl.nebenkostenM2Monat });
      else if (zahlOk(e.preisMonat)) nkFehlt.push(e.name || e.id);
    });
    if (nkFehlt.length) hinweise.push(nkFehlt.join(', ') + ': ohne Nebenkosten (Betriebskosten, Grundsteuer, Versicherung); im Lagerplaner unter Kosten angeben oder hier als Position anlegen');
    var j0 = jahre[0], j1 = jahre[jahre.length - 1];
    (U.investitionen || []).forEach(function (x) {
      if (!zahlOk(x.menge)) return;
      var e = eintrag(x.id, 'capex', { name: x.name || x.id, kategorie: x.kategorie || 'Regale & Lagertechnik', vonJahr: j0, bisJahr: j1, zinsen: true }, { menge: x.menge, preis: ok(x.preis) ? x.preis : undefined });
      if (x.teile) e.teile = x.teile;
      if (!zahlOk(e.preis)) hinweise.push((e.name || e.id) + ': Stückpreis fehlt');
    });
    (U.ffz || []).forEach(function (f) {
      if (!zahlOk(f.anzahl)) return;
      var kauf = ffzListe({ N: N, o: o, st: st, hinweise: hinweise }, f, schluessel(f.id)) === 'capex', e;
      if (kauf) {
        e = eintrag(f.id, 'capex', { name: f.name || f.id, kategorie: 'FFZ & Fahrzeuge', vonJahr: j0, bisJahr: j1, zinsen: true }, { menge: f.anzahl }, f.typ);
        if (!zahlOk(e.preis) && zahlOk(f.preis)) {
          e.preis = f.preis; e.richtwert = 'lagerplaner';
          hinweise.push((e.name || e.id) + ': Kaufpreis ' + f.preis + ' € je Fahrzeug als Richtwert des Lagerplaners eingesetzt; Angebot einholen');
        }
        if (!zahlOk(e.preis)) fehlt(e, 'Kaufpreis je Fahrzeug fehlt (den Preis pflegt die Kalkulation)');
      } else {
        e = eintrag(f.id, 'positionen', { name: f.name || f.id, block: 'opex', art: 'leasing' }, { menge: f.anzahl }, f.typ);
        // Richtwert des Lagerplaners nur als Vorschlag, solange die Kalkulation keinen Preis hat (den Preis pflegt die Kalkulation)
        if (!zahlOk(e.preisMonat) && zahlOk(f.preisMonat)) {
          e.preisMonat = f.preisMonat; e.richtwert = 'lagerplaner';
          hinweise.push((e.name || e.id) + ': ' + (f.beschaffung === 'miete' ? 'Miete' : 'Leasingrate') + ' ' + f.preisMonat + ' € je Fahrzeug und Monat als Richtwert des Lagerplaners eingesetzt; Angebot einholen');
        }
        if (!zahlOk(e.preisMonat)) fehlt(e, (f.beschaffung === 'miete' ? 'Miete' : 'Leasingrate') + ' je Fahrzeug und Monat fehlt (den Preis pflegt die Kalkulation)');
        if (zahlOk(f.laufzeitMonate) && laufzeit && f.laufzeitMonate < laufzeit - 0.5) hinweise.push((e.name || e.id) + ': Vertragslaufzeit ' + f.laufzeitMonate + ' Monate ist kürzer als die Laufzeit des Angebots (' + Math.round(laufzeit) + ' Monate)');
      }
      gAnzahlHinweis(e, f.anzahl, hinweise);
    });
    gStandortDazu({ N: N, o: o, q: q, hinweise: hinweise }, U.ffz || []);
    // Einträge, die der Lagerplaner nicht mehr liefert
    var stText = st ? ' (' + st.name + ')' : '';
    ['capex', 'positionen'].forEach(function (l) {
      N[l] = N[l].filter(function (e) {
        if (genutzt[e.id] || !vomStandort(e, stId)) return true;   // andere Standorte bleiben
        if (angabeFehlt(U, l, e, schluessel)) { hinweise.push((e.name || e.id) + ': Angabe fehlt im Lagerplaner, der bisherige Wert bleibt; prüfen'); return true; }
        var lp = e.lp; if (e.pzt) { delete e.lp; delete e.lpStandort; delete e.lpMenge; hinweise.push((e.name || e.id) + LA.wegText(AW, lp, stText) + ' und bleibt als Gerät des Prozesszeitentools'); return true; }
        hinweise.push((e.name || e.id) + LA.wegText(AW, lp, stText) + ' und wurde entfernt');
        if (N.verteilung && N.verteilung[e.id]) delete N.verteilung[e.id];
        return false;
      });
    });
    if (neuOhneVt.length) hinweise.push(neuOhneVt.length + ' neue Kostenposition' + (neuOhneVt.length > 1 ? 'en' : '') + ' aus dem Lagerplaner ohne Verteilung: in der Verteilung den Preisbausteinen zuordnen');
    // Nutzungsszenario (optional, ab Lagerplaner mit Szenarien): vermerken; Wechsel und Abweichungen von den Prämissen als Hinweis
    var nu = nutzungAus(U), vorNu = st ? vorSt[st.id] && vorSt[st.id].nutzung : vorQ.nutzung;
    if (nu && vorNu && vorNu.id && vorNu.id !== nu.id) hinweise.push('Nutzungsszenario im Lagerplaner geändert: ' + (vorNu.name || vorNu.id) + ' → ' + nu.name);
    if (nu && nu.abweichungen) hinweise.push('Nutzungsszenario „' + nu.name + '“: ' + nu.abweichungen.length + ' Eingabe' + (nu.abweichungen.length > 1 ? 'n weichen' : ' weicht') + ' von den Prämissen ab (' + nu.abweichungen.join('; ') + ')');
    var stand = { erstellt: U.erstellt, preisstand: U.preisstand && U.preisstand.datum, nutzung: nu || undefined, lager: lagerbasis(U.lager), freigabe: freigabeAus(U),
      machbarkeit: mh.machbarkeit, hinweise: mh.hinweise, fehlt: fehltAus(U), ausgelassen: AW.liste.length ? AW.liste : undefined };
    if (st) {   // je Standort vermerken; die Lagerbasis ist die Summe über alle Standorte
      var alle = {}; Object.keys(vorSt).forEach(function (k) { alle[k] = copy(vorSt[k]); });
      var eigen = { name: st.name }; if (o.zeit) eigen.uebernommen = o.zeit; if (o.datei) eigen.datei = o.datei;
      Object.keys(stand).forEach(function (k) { if (stand[k] !== undefined && stand[k] !== '') eigen[k] = stand[k]; });
      alle[st.id] = eigen;
      stand.lager = lagerSumme(Object.keys(alle).map(function (k) { return alle[k].lager; }));
      stand.standorte = alle; delete stand.ausgelassen;   // steht je Standort
      if (Object.keys(alle).length > 1) hinweise.push('Lagerplaner: ' + Object.keys(alle).length + ' Standorte übernommen (' + Object.keys(alle).map(function (k) { return alle[k].name || k; }).join(', ') + ')');
    }
    vermerke(N, LP, o, stand);
    return { projekt: N, aenderungen: V.unterschiede(P, N), hinweise: hinweise, zuordnung: zuordnung, konflikte: konflikte, posten: AW.posten };
  }

  // ───── Vorgaben aus dem Leitstand (Format ls-vorgaben) ─────
  // Der Leitstand führt Preisbausteine (Name, Einheit) und Mengen je Jahr (Aufgabenteilung im Prozesszeitentool, docs/ZUSAMMENARBEIT.md).
  // Übernommen werden die Mengen mit Abgleich: Eine Eingabe der Kalkulation bleibt führend und wird als übersteuert gemeldet.
  // Neue Preisbausteine bekommen Name, Einheit, Mengen und Option; Abrechnungsart, Preise, Status und Name pflegt danach die Kalkulation.
  // Preisbausteine, die der Leitstand nicht mehr nennt, bleiben (Hinweis). Der Projektkopf kommt vom Leitstand (Nr. 63), die Laufzeit nicht.
  // Ist ein Preisbaustein mit dem Leitstand verknüpft (ls), liefert das Prozesszeitentool dafür keine Mengen mehr, nur einen Hinweis.
  function mengenFuehrtLeitstand(q, m, hinweise) {
    if (!m) return;
    var ab = Object.keys(m).filter(function (y) { return !gleich(jahrWert(q.mengen, +y), m[y]); });
    if (ab.length) hinweise.push((q.name || q.id) + ': Mengen führt der Leitstand; das Prozesszeitentool rechnet ' + ab.map(function (y) { return y + ' mit ' + m[y]; }).join(', '));
  }
  // Jahre ohne Menge neben Jahren mit Menge: Leitstand und Prozesszeitentool rechnen dort 0, in der Kalkulation gälte sonst das Vorjahr
  function luecken0(m, jahre, name, hinweise) {
    if (!m || !Object.keys(m).some(function (y) { return m[y] > 0; })) return m;
    var leer = jahre.filter(function (y) { return m[y] === undefined; }); if (!leer.length) return m;
    leer.forEach(function (y) { m[y] = 0; });
    if (hinweise) hinweise.push(name + ': ' + leer.join(', ') + ' ohne Menge in der Übergabe, mit 0 übernommen');
    return m;
  }
  // Alle Stunden ohne Gegenstück: keine alte Verteilung stehen lassen
  function verteilungAlt(N, f, hOhne) { var alt = N.verteilung[f.id]; if (hOhne > 0 && alt && alt.quelle === QUELLE) delete N.verteilung[f.id]; }
  // Stunden je Einheit und Preisbaustein; null, wenn einer keine Menge hat. Leeres Jahr = wie Vorjahr, wie der Kern
  function treiberAus(N, h, jahre) {
    var tr = {};
    return Object.keys(h).every(function (pb) {
      var q = (N.preise || []).filter(function (x) { return x.id === pb; })[0], m = 0;
      jahre.forEach(function (y) { var v = q ? jahrWert(q.mengen, y) : undefined; if (ok(v)) m += v; });
      tr[pb] = h[pb] / m; return m > 0;
    }) ? tr : null;
  }
  function gleicherName(L, p, vergeben) {   // zwei Bausteine des Prozesszeitentools gehen nie auf denselben Preisbaustein
    return p.name ? L.filter(function (x) { return !vergeben[x.id] && x.name && x.name.trim().toLowerCase() === p.name.trim().toLowerCase(); })[0] : undefined;
  }
  // Zuordnung der letzten Übernahme (Kennung im Prozesszeitentool → Preisbaustein), soweit es den Baustein noch gibt; die Wahl im Dialog geht vor
  function pbGemerkt(P, wahl) {
    var alt = (P.quellen && P.quellen[QUELLE] && P.quellen[QUELLE].zuordnung) || [], w = {};
    alt.forEach(function (z) { if ((P.preise || []).some(function (x) { return x.id === z.preis; })) w[z.pzt] = z.preis; });
    Object.keys(wahl || {}).forEach(function (k) { w[k] = wahl[k]; });
    return w;
  }
  function pbMerken(ex, liste) {
    var l = liste.filter(function (b) { return b.preis && b.preis !== b.pzt; }).map(function (b) { return { pzt: b.pzt, preis: b.preis }; });
    if (l.length) ex.zuordnung = l;
  }
  // Mengen eines Preisbausteins aus dem Prozesszeitentool: führend wie die FTE, außer der Leitstand führt sie (q.ls)
  function pbMengen(q, p, jahre, o, protokoll) {
    if (!p.mengen) return;
    var m = luecken0(jahresreihe(p.mengen, jahre), jahre, q.name || q.id, q.ls ? null : protokoll.hinweise);
    if (q.ls) mengenFuehrtLeitstand(q, m, protokoll.hinweise); else abgleichen(q, { mengen: m || undefined }, o, protokoll);
  }
  function lsName(x) { return String(x.name || '').trim().toLowerCase(); }
  // Bestehender Preisbaustein zu einem der Vorgaben: Verknüpfung, sonst gleiche Kennung, sonst gleicher Name
  function lsFinde(L, b) {
    var q = L.filter(function (x) { return x.ls === b.id; })[0]; if (q) return { q: q, wie: 'kennung' };
    q = L.filter(function (x) { return !x.ls && x.id === b.id; })[0]; if (q) return { q: q, wie: 'kennung' };
    var n = lsName(b);
    q = n ? L.filter(function (x) { return !x.ls && lsName(x) === n; })[0] : null;
    return q ? { q: q, wie: 'name' } : null;
  }
  function lsNeu(N, b) {
    var vergeben = {}, id = b.id, k = 2;
    (N.preise || []).concat(N.personal || [], N.capex || [], N.positionen || [], N.overhead || []).forEach(function (x) { vergeben[x.id] = 1; });
    while (vergeben[id]) { id = 'ls-' + slug(b.id) + (k > 2 ? '-' + k : ''); k++; }
    var q = { id: id, name: b.name || b.id }; if (b.option === true) q.option = true;
    (N.preise = N.preise || []).push(q);
    return { q: q, wie: 'neu' };
  }
  // wahl: { Kennung im Leitstand: Kennung in der Kalkulation | 'neu' | '-' }
  function lsZiel(N, b, wahl) {
    var L = N.preise || [], w = wahl[b.id];
    if (w === '-') return { q: null, wie: null };
    if (w === 'neu') return L.filter(function (x) { return x.ls === b.id; }).map(function (x) { return { q: x, wie: 'kennung' }; })[0] || lsNeu(N, b);
    if (w) { var z = L.filter(function (x) { return x.id === w; })[0]; return { q: z || null, wie: z ? 'zuordnung' : null }; }
    return lsFinde(L, b) || lsNeu(N, b);
  }
  // Projektkopf: Projekt, Kunde, Standort und Nummer gibt der Leitstand vor (Nr. 63), bis der Kopf gelöst ist (kopf.frei).
  // Die Laufzeit ist eine Eingabe der Kalkulation und bleibt; Abweichungen stehen als Hinweis im Dialog.
  var LS_KOPF = [['name', 'Projekt'], ['kunde', 'Kunde'], ['standort', 'Standort'], ['nummer', 'Nummer']];
  function kopfText(v) { return typeof v === 'string' ? v.trim().slice(0, 120) : ''; }
  function kopfAus(U) {
    var p = istObj(U.projekt) ? U.projekt : {}, k = {};
    LS_KOPF.forEach(function (f) { if (kopfText(p[f[0]])) k[f[0]] = kopfText(p[f[0]]); });
    return k;
  }
  function laufzeitAus(U) {
    var p = istObj(U.projekt) ? U.projekt : {};
    return kopfText(p.sop) && kopfText(p.eop) ? { sop: kopfText(p.sop), eop: kopfText(p.eop) } : undefined;
  }
  function lsProjekt(N, U, hinweise) {
    var p = istObj(U.projekt) ? U.projekt : {}, k = kopfAus(U), z = N.zeitraum || {}, ab = [];
    N.kopf = N.kopf || {};
    if (N.kopf.frei) LS_KOPF.forEach(function (f) { if (k[f[0]] && N.kopf[f[0]] !== k[f[0]]) ab.push(f[1] + ' ' + k[f[0]] + ' statt ' + (N.kopf[f[0]] || '–')); });
    else Object.keys(k).forEach(function (f) { N.kopf[f] = k[f]; });
    if (kopfText(p.kennung)) N.kopf.kennung = kopfText(p.kennung);
    [['SOP', p.sop, z.sop], ['EOP', p.eop, z.eop]].forEach(function (f) { if (f[1] && f[2] && f[1] !== f[2]) ab.push(f[0] + ' ' + f[1] + ' statt ' + f[2]); });
    if (ab.length) hinweise.push('Projektdaten im Leitstand abweichend (die Kalkulation behält ihre): ' + ab.join(', '));
  }
  // Gehört die Datei zu einem anderen Projekt? Verglichen wird die Projektkennung des Leitstands; fehlt sie auf einer Seite, die
  // Nummer, ohne Nummer der Kunde (Nr. 99). Fehlt auch das, gibt es keinen Hinweis
  function anderesProjekt(N, U, hinweise) {
    var k = N.kopf || {}, p = istObj(U.projekt) ? U.projekt : {}, beide = function (f) { return kopfText(k[f]) && kopfText(p[f]); };
    if (beide('kennung')) {
      if (kopfText(k.kennung) !== kopfText(p.kennung)) hinweise.unshift('Achtung, anderes Projekt: Die Datei gehört laut Projektkennung nicht zu dieser Kalkulation');
      return;
    }
    var f = beide('nummer') ? 'nummer' : beide('kunde') ? 'kunde' : null;
    if (f && gNorm(kopfText(k[f])) !== gNorm(kopfText(p[f]))) hinweise.unshift('Achtung, vermutlich anderes Projekt: ' + (f === 'nummer' ? 'Nummer' : 'Kunde') + ' der Datei ' + kopfText(p[f]) + ', in der Kalkulation ' + kopfText(k[f]));
  }
  // Einen Preisbaustein der Vorgaben übernehmen: verknüpfen, Einheit beim Anlegen, Mengen mit Abgleich
  function lsBaustein(q, b, jahre, o, protokoll) {
    q.ls = b.id;
    // Einheit: beim Anlegen aus dem Leitstand, danach pflegt sie die Kalkulation (Hinweis bei Abweichung)
    if (b.einheit && !q.einheit) q.einheit = b.einheit;
    else if (b.einheit && q.einheit !== b.einheit) protokoll.hinweise.push((q.name || q.id) + ': Einheit im Leitstand ' + b.einheit + ', in der Kalkulation ' + q.einheit);
    // Mengen nur, wenn der Leitstand sie nennt: sonst bleiben die der Kalkulation
    var m = jahre.length ? luecken0(jahresreihe(b.mengen, jahre), jahre, q.name || q.id, protokoll.hinweise) : b.mengen;
    if (m) abgleichen(q, { mengen: m }, o, protokoll);
  }
  function uebernimmLeitstand(P, U, o) {
    o = o || {}; U = bereinige(U, LS);
    var N = copy(P), hinweise = (U._lesehinweise || []).slice(), konflikte = [], q = { konflikte: konflikte, hinweise: hinweise }, liste = [], neu = [], gesehen = {};
    version(U, 'des Leitstands', hinweise);
    var jahre = (Array.isArray(U.jahre) ? U.jahre : []).map(String);
    (U.preisbausteine || []).forEach(function (b) {
      var z = lsZiel(N, b, o.preisbausteine || {});
      liste.push({ ls: b.id, name: b.name || b.id, preis: z.q ? z.q.id : null, wie: z.wie });
      if (!z.q) return;
      gesehen[z.q.id] = 1; if (z.wie === 'neu') neu.push(z.q.name);
      lsBaustein(z.q, b, jahre, o, q);
    });
    (N.preise || []).forEach(function (x) { if (x.ls && !gesehen[x.id]) hinweise.push((x.name || x.id) + ': nicht mehr in den Vorgaben des Leitstands, bleibt in der Kalkulation'); });
    if (neu.length) hinweise.push((neu.length === 1 ? 'Preisbaustein ' + neu[0] : neu.length + ' Preisbausteine') + ' aus dem Leitstand angelegt' + (neu.length > 1 ? ' (' + neu.join(', ') + ')' : '') + ': Abrechnungsart und Preise fehlen noch');
    anderesProjekt(N, U, hinweise);
    lsProjekt(N, U, hinweise);
    vermerke(N, LS, o, { kopf: kopfAus(U), laufzeit: laufzeitAus(U), erstellt: typeof U.erstellt === 'string' ? U.erstellt : undefined, freigabe: freigabeAus(U) });
    return { projekt: N, aenderungen: V.unterschiede(P, N), hinweise: hinweise, zuordnung: [], konflikte: konflikte, preisbausteine: liste };
  }

  var API = { bereinige: bereinige, wechsleBeschaffung: wechsleBeschaffung, uebernimm: uebernimm, uebernimmLager: uebernimmLager, uebernimmLeitstand: uebernimmLeitstand, zuschlagNachziehen: zuschlagNachziehen, uebersteuerungen: uebersteuerungen, erkenne: erkenne, leer: leer, zeitZu: zeitZu, standZu: standVermerkt, verzicht: LA.verzicht, setzeVerzicht: LA.setzeVerzicht, machbarkeitText: machbarkeitText, FUEHREND: FUEHREND, QUELLE: QUELLE, LP: LP, LS: LS, PZT_VERSION: PZT_VERSION, FORMAT_VERSION: FORMAT_VERSION };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PZKALKUE = API;
})(typeof window !== 'undefined' ? window : this);
