  /* Bewertung: Risiko & Szenarien (Kipppunkte, Tornado, Spannen, Ereignisse, Monte-Carlo; src/risiko.js, src/monte-carlo.js) und
   * Varianten & Verhandlung (Hebel, Vergleich, Verhandlungsspielraum; src/varianten.js). Die Rechnungen laufen nur in ihrer Ansicht
   * und werden je Projektstand zwischengespeichert. */
  var RK_CACHE = { key: null };
  // Schlüssel der Rechnung: Projektakte ohne den festgehaltenen Risikosatz-Vorschlag (Begründung und Vermerk ändern keine Zahl)
  function rkSchluessel(P) {
    var o = Object.assign({}, P); delete o.preisuntergrenze;
    if (P.risiko && P.risiko.vorschlag) { o.risiko = Object.assign({}, P.risiko); delete o.risiko.vorschlag; if (!Object.keys(o.risiko).length) delete o.risiko; }
    return JSON.stringify(o);
  }
  function rkDaten() {
    var key = rkSchluessel(S.P);
    if (RK_CACHE.key !== key) {
      var pr = RS.parameter(S.P), ev = RS.ereignisse(S.P), kp = null, to = null;
      if (!pr.fehler.length && !ev.fehler.length) { var kt = RS.kippUndTornado(S.P); kp = kt.kipppunkte; to = kt.tornado; }
      RK_CACHE = { key: key, pr: pr, ev: ev, kp: kp, to: to };
    }
    return RK_CACHE;
  }
  // Parameterwert nach Art: Faktor (1 = Plan), Delta (Prozentpunkte je Jahr), Wert (Tage)
  function rkWert(art, v, rel) {
    if (!istZahl(v)) return '–';
    if (art === 'faktor') return rel ? (v >= 1 ? '+' : '−') + zahl(Math.abs(v - 1) * 100, 1) + ' %' : zahl(v * 100, 1) + ' %';
    if (art === 'delta') return (v > 0 ? '+' : v < 0 ? '−' : '±') + zahl(Math.abs(v) * 100, 2) + ' Pp.';
    return zahl(v, 1) + ' Tage';
  }
  function rkKipp(z, k) {
    var x = z[k]; if (!x) return '–';
    if (x.bereits) return '<span class="red">bereits</span>';
    if (x.wert === null || x.wert === undefined) return '<span class="dim">nicht bis ' + esc(rkWert(z.art, x.jenseits, z.art === 'faktor')) + '</span>';
    return (x.inSpanne ? '<b class="amber">' : '') + esc(rkWert(z.art, x.wert)) + (x.inSpanne ? '</b>' : '') + '<br><small class="dim">(' + esc(rkWert(z.art, x.abstand + (z.art === 'faktor' ? 1 : 0), z.art === 'faktor')) + (z.art === 'faktor' ? '' : ' Abstand') + ')</small>';
  }
  function rkTornado(to) {
    var Z = to.zeilen.filter(function (z) { return z.wirkung > 0.5; }).slice(0, 12), b = to.basis.ergebnis;
    if (!Z.length) return '<p class="hinweis">Keine Wirkung.</p>';
    var lo = Math.min(b, Math.min.apply(null, Z.map(function (z) { return Math.min(z.ergebnisLo, z.ergebnisHi); }))), hi = Math.max(b, Math.max.apply(null, Z.map(function (z) { return Math.max(z.ergebnisLo, z.ergebnisHi); })));
    var w = hi - lo || 1, x = function (v) { return ((v - lo) / w * 100).toFixed(2); };
    return '<div class="tor" role="table" aria-label="Tornado: Ergebnis an den Enden der Spannen">' + Z.map(function (z) {
      var a = Math.min(z.ergebnisLo, z.ergebnisHi), e = Math.max(z.ergebnisLo, z.ergebnisHi), loLinks = z.ergebnisLo <= z.ergebnisHi;
      var tip = z.label + '|' + (z.typ === 'ereignis' ? 'bei Eintritt ' + euro(z.ergebnisHi) + ' (Wahrscheinlichkeit ' + pct(z.wahrscheinlichkeit, 0) + ')' : 'untere Grenze ' + rkWert(z.art, z.lo) + ': ' + euro(z.ergebnisLo) + '|obere Grenze ' + rkWert(z.art, z.hi) + ': ' + euro(z.ergebnisHi));
      return '<div class="zr" role="row"><div class="tor-l" role="rowheader">' + esc(z.label) + '</div><div class="tor-b" role="cell"><i class="basis" style="left:' + x(b) + '%"></i>' +
        '<i class="seg ' + (loLinks ? 's1' : 's2') + '" style="left:' + x(a) + '%;width:' + Math.max(0.4, (Math.min(b, e) - a) / w * 100).toFixed(2) + '%" tabindex="0" data-dia="' + esc(tip) + '"></i>' +
        (e > b ? '<i class="seg ' + (loLinks ? 's2' : 's1') + '" style="left:' + x(Math.max(a, b)) + '%;width:' + Math.max(0.4, (e - Math.max(a, b)) / w * 100).toFixed(2) + '%" tabindex="0" data-dia="' + esc(tip) + '"></i>' : '') +
        '</div><div class="tor-v" role="cell">' + euroK(z.ergebnisLo) + ' / ' + euroK(z.ergebnisHi) + '</div></div>';
    }).join('') + '</div><div class="legende"><span><i class="s1"></i>untere Grenze der Spanne</span><span><i class="s2"></i>obere Grenze (Ereignis: bei Eintritt)</span><span><i class="basis"></i>Ergebnis im Plan ' + euroK(b) + '</span></div>';
  }
  function rkSpanneIndex(id) { var L = (S.P.risiko && S.P.risiko.parameter) || []; for (var i = 0; i < L.length; i++) if (L[i].id === id) return i; return -1; }

  ANSICHTEN.risiko = function () {
    var P = S.P;
    var h = ansichtKopf(REG_BY.risiko, 'Was passiert bei festem Angebot mit dem Ergebnis, wenn Mengen, Tarif, Personalbedarf oder Sachkosten anders kommen?');
    if (!ok()) return h + '<div class="card"><p class="leer-text">Die Kalkulation ist gesperrt; erst die Fehler in den Prüfungen beheben.</p></div>';
    var D = rkDaten();
    if (D.pr.fehler.length || D.ev.fehler.length) h += '<div class="card"><h3>Eingaben zum Risiko fehlerhaft</h3><ul>' + D.pr.fehler.concat(D.ev.fehler).map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul></div>';
    if (D.kp) {
      var ziel = D.kp.zielmarge;
      h += '<div class="card"><h3>Kipppunkte</h3><p class="hinweis" style="margin-top:0">Ergebnis im Plan ' + euro(D.kp.basis.ergebnis) + ' (' + pct(D.kp.basis.marge) + ' vom Umsatz, vor Risiko). Je Parameter der Wert, ab dem ' + (istZahl(ziel) ? 'die Ziel-EBITA-Marge ' + pct(ziel) + ' verfehlt wird' : 'die Ziel-EBITA-Marge verfehlt wird (nicht gesetzt)') + ' und ab dem Verlust entsteht. Fett: innerhalb der Spanne.</p>' +
        '<div class="tw"><table class="tb"><thead><tr><th>Parameter</th><th>Spanne</th><th class="z">Marge unten</th><th class="z">Marge oben</th><th>schadet</th><th class="z">Ziel-EBITA-Marge verfehlt ab</th><th class="z">Verlust ab</th></tr></thead><tbody>' +
        D.kp.zeilen.map(function (z) {
          return '<tr><td class="name">' + esc(z.label) + '<span class="sub">' + esc(z.gruppe) + ' · ' + esc(z.quelle === 'nachkalkulation' ? 'Nachkalkulation' : z.quelle === 'projekt' ? 'im Projekt gesetzt' : 'Vorschlag') + '</span></td>' +
            '<td style="white-space:nowrap">' + esc(rkWert(z.art, z.lo)) + ' – ' + esc(rkWert(z.art, z.hi)) + '</td><td class="z">' + pct(z.margeLo) + '</td><td class="z">' + pct(z.margeHi) + '</td>' +
            '<td>' + (z.kritisch === 'unten' ? 'nach unten' : z.kritisch === 'oben' ? 'nach oben' : '<span class="dim">ohne Wirkung</span>') + '</td><td class="z">' + rkKipp(z, 'ziel') + '</td><td class="z">' + rkKipp(z, 'verlust') + '</td></tr>';
        }).join('') + '</tbody></table></div></div>';
      h += '<div class="card"><h3>Tornado: Ergebnis an den Enden der Spannen</h3>' + rkTornado(D.to) + '</div>';
    }
    // Spannen
    var L = (P.risiko && P.risiko.parameter) || [];
    h += '<div class="card"><div class="card-kopf"><h3>Spannen</h3></div><div class="tw"><table class="tb"><thead><tr><th>Parameter</th><th>Herkunft</th><th class="z">untere Grenze</th><th class="z">obere Grenze</th><th>Begründung</th><th><span class="sr-only">Aktion</span></th></tr></thead><tbody>' +
      D.pr.params.map(function (p) {
        var i = rkSpanneIndex(p.id), b = ['risiko', 'parameter', i], art = p.art, typ = art === 'wert' ? 'zahl' : 'pct';
        var her = p.quelle === 'nachkalkulation' ? 'Nachkalkulation' + (p.stand ? ' ' + p.stand : '') : p.quelle === 'projekt' ? 'im Projekt' : 'Vorschlag';
        if (i < 0) return '<tr><td class="name">' + esc(p.label) + '</td><td><span class="chip">' + esc(her) + '</span></td><td class="z">' + esc(rkWert(art, p.lo)) + '</td><td class="z">' + esc(rkWert(art, p.hi)) + '</td><td class="dim">–</td>' +
          '<td class="c"><button type="button" class="btn klein" data-act="rk-setzen" data-id="' + esc(p.id) + '">anpassen</button></td></tr>';
        return '<tr><td class="name">' + esc(p.label) + '</td><td><span class="chip abw">' + esc(her) + '</span></td>' +
          '<td class="z">' + eingabe(b.concat('lo'), typ, { klasse: 'zelle', label: p.label + ' untere Grenze', einheit: art === 'faktor' ? '% Plan' : art === 'delta' ? 'Pp.' : 'Tage' }) + '</td>' +
          '<td class="z">' + eingabe(b.concat('hi'), typ, { klasse: 'zelle', label: p.label + ' obere Grenze', einheit: art === 'faktor' ? '% Plan' : art === 'delta' ? 'Pp.' : 'Tage' }) + '</td>' +
          '<td>' + eingabe(b.concat('begruendung'), 'text', { klasse: 'zelle' + (L[i].begruendung ? '' : ' fehl-leer'), label: p.label + ' Begründung', platzhalter: 'Quelle der Spanne' }) + '</td>' +
          '<td class="c"><button type="button" class="btn klein" data-act="rk-vorschlag" data-id="' + esc(p.id) + '" title="Spanne des Projekts entfernen">Vorschlag</button></td></tr>';
      }).join('') + '</tbody></table></div><p class="hinweis tt">Vorschläge liegen symmetrisch um den Plan, bei den Mengen ±10 %. Hat der Standort nur einen Kunden, die Mengenspanne aus dessen Abrufverhalten begründen und nicht beim Vorschlag belassen. Spannen aus der Nachkalkulation laufender Projekte kommen mit den Stammdaten der Gesellschaft; erst mit ihnen gibt die Simulation ein Urteil über den Risikosatz.</p></div>';
    // Ereignisse (in Light nur, wenn genutzt)
    var E = (P.risiko && P.risiko.ereignisse) || [];
    if (zeige('ereignisse')) {
    h += '<div class="card"><div class="card-kopf"><h3>Ereignisse' + lightMarke('ereignisse') + '</h3><div class="aktionen"><button type="button" class="btn klein" data-act="ev-neu">+ Ereignis</button>' + vorlagenWahl('ereignis', 'Vorlage', EREIGNIS_VORLAGEN.map(function (v) { return v.name; }), 'Typische Ereignisse ohne Betrag: Betrag oder Faktor und Wahrscheinlichkeit selbst eintragen') + '</div></div>' +
      (E.length ? '<div class="tw"><table class="tb"><thead><tr><th>Ereignis</th><th class="z" title="Wahrscheinlichkeit, dass das Ereignis eintritt">Wahrsch.</th><th>Wirkung</th><th class="z" title="Faktor auf Menge oder Personalbedarf, bei Kosten der Betrag je Jahr, bei Malus der Betrag je Vorfall oder der Anteil am Monatsumsatz">Faktor/<wbr>Betrag</th><th class="z" title="Nur bei Malus: erwartete Vorfälle oder betroffene Monate je Jahr">je Jahr</th><th class="z">ab</th><th class="z">bis</th><th>Begründung</th><th><span class="sr-only">Aktion</span></th></tr></thead><tbody>' +
        E.map(function (e, k) {
          var b = ['risiko', 'ereignisse', k];
          return '<tr><td>' + eingabe(b.concat('name'), 'text', { klasse: 'zelle ev-name', label: 'Ereignis ' + (k + 1) + ' Bezeichnung' }) + '</td><td class="z">' + eingabe(b.concat('wahrscheinlichkeit'), 'pct', { klasse: 'zelle', label: 'Wahrscheinlichkeit' }) + '</td>' +
            '<td>' + eingabe(b.concat('wirkung'), 'wahl', { klasse: 'zelle', label: 'Wirkung', leer: false, werte: [['kosten', 'Kosten (€ je Jahr)'], ['menge', 'Mengen (Faktor)'], ['personal', 'Personalbedarf (Faktor)'], ['malus', 'Malus (€ je Vorfall)'], ['malusAnteil', 'Malus (% vom Monatsumsatz)']], nach: 'ereignis' }) + '</td>' +
            '<td class="z">' + ereignisWert(e, b) + '</td><td class="z">' + ereignisAnzahl(e, b) + '</td>' +
            '<td class="z">' + eingabe(b.concat('abJahr'), 'ganz', { klasse: 'zelle', label: 'ab Jahr' }) + '</td><td class="z">' + eingabe(b.concat('bisJahr'), 'ganz', { klasse: 'zelle', label: 'bis Jahr' }) + '</td>' +
            '<td>' + eingabe(b.concat('begruendung'), 'text', { klasse: 'zelle' + (e.begruendung ? '' : ' fehl-leer'), label: 'Begründung', platzhalter: 'Quelle der Schätzung' }) + '</td>' +
            '<td class="c"><button type="button" class="ib weg" data-act="ev-weg" data-k="' + k + '" aria-label="Ereignis löschen">✕</button></td></tr>';
        }).join('') + '</tbody></table></div>' : '<p class="hinweis">Keine Ereignisse. Typisch: längerer Anlauf, Mengeneinbruch, vorzeitige Kündigung mit nicht erstattetem Restbuchwert.</p>') + '</div>';
    }
    // Monte-Carlo
    var mc = S.mc && S.mc.key === RK_CACHE.key ? S.mc.r : null;
    h += '<div class="card"><div class="card-kopf"><h3>Simulation (Monte-Carlo)</h3><div class="aktionen"><button type="button" class="btn prim" data-act="mc-rechnen">' + (mc ? 'Neu rechnen' : 'Simulation rechnen') + ' (2.000 Läufe)</button></div></div>';
    if (S.mc && !mc) h += '<p class="hinweis">Die Eingaben haben sich seit der letzten Simulation geändert.</p>';
    if (mc && mc.gesperrt) h += '<p class="hinweis">' + esc((mc.fehler || []).join('; ')) + '</p>';
    else if (mc) {
      var rp = mc.risikopruefung, st = mc.stat, w = mc.wahrscheinlichkeit;
      h += '<div class="felder eng">' + anzeige('Ergebnis (Median)', euro(st.ergebnis.p50)) + anzeige('Ergebnis P5 bis P95', euroK(st.ergebnis.p5) + ' bis ' + euroK(st.ergebnis.p95)) +
        anzeige('Marge P5 bis P95', pct(st.marge.p5) + ' bis ' + pct(st.marge.p95)) + anzeige('Ziel-EBITA-Marge verfehlt', pct(w.zielVerfehlt, 1)) + anzeige('Verlust', pct(w.verlust, 1)) +
        anzeige('Risikobetrag aufgebraucht', pct(w.risikoAufgebraucht, 0)) + '</div>' +
        '<h3 style="margin-top:12px">Reicht der Risikosatz?</h3><div class="felder eng">' + anzeige('Risikosatz im Angebot', pct(rp.risikosatz, 2) + ' · ' + euro(rp.risikoBetrag)) +
        anzeige('nötig bei ' + pct(rp.sicherheit, 0) + ' Sicherheit', pct(rp.noetigerRisikosatz, 2)) + anzeige('nötiger Risikobetrag', rp.puffer === null ? '–' : euro(rp.puffer), { erkl: rp.pufferReicht === null ? '' : rp.pufferReicht ? 'im Angebot gedeckt' : 'im Angebot nicht gedeckt' }) +
        anzeige('Urteil', rp.urteil ? esc(rp.urteil) : '<span class="dim">kein Urteil</span>', { erkl: esc((rp.gruende || []).join('; ')) }) + '</div>' + rkVorschlagHtml() +
        '<h3 style="margin-top:12px">Preisuntergrenze je Preisbaustein</h3><div class="tw"><table class="tb"><thead><tr><th>Preisbaustein</th><th class="z">Preis</th><th class="z" title="Preis ohne Verhandlungsaufschlag">Walkaway</th><th class="z">Preisuntergrenze</th><th class="z" title="Preis − Preisuntergrenze">Spielraum</th><th class="z" title="Selbstkosten, die in diesem Anteil der Läufe nicht überschritten werden; liegt der Preis darunter, heißt die Freigabe „Zu prüfen“">Selbstkosten</th></tr></thead><tbody>' +
        mc.preise.map(function (p) { var kt = ktVon(p.id); return '<tr><td class="name">' + esc(p.name) + '</td><td class="z">' + euroPreis(p.preis, kt) + '</td><td class="z">' + euroPreis(p.walkaway, kt) + '</td><td class="z">' + euroPreis(p.preisuntergrenze, kt) + '</td><td class="z' + (p.spielraum < 0 ? ' neg' : '') + '">' + euroPreis(p.spielraum, kt) + '</td><td class="z' + (p.spielraumBisSelbstkosten < 0 ? ' neg' : '') + '">' + euroPreis(p.selbstkostenBeiSicherheit, kt) + '</td></tr>'; }).join('') +
        '</tbody></table></div><p class="hinweis tt" data-an="Preisuntergrenze">Preisuntergrenze: Preis, der bei ' + pct(rp.sicherheit, 0) + ' der Läufe Selbstkosten, Umlagen und Gewinn deckt; ohne Risikozuschlag, denn eingetretenes Risiko steckt schon in den Kosten des Laufs. Negativer Spielraum heißt meist: Der Risikosatz ist für diese Sicherheit zu klein. „Zu prüfen“ heißt die Freigabe erst, wenn der Preis auch unter den Selbstkosten bei dieser Sicherheit liegt.</p>' +
        '<h3 style="margin-top:12px">Einfluss auf das Ergebnis</h3><div class="tw"><table class="tb"><thead><tr><th>Parameter</th><th class="z">Rangkorrelation</th><th class="z">Anteil der Streuung</th></tr></thead><tbody>' +
        mc.einfluss.slice(0, 8).map(function (e) { return '<tr><td>' + esc(e.label) + '</td><td class="z">' + zahl(e.rho, 2) + '</td><td class="z">' + pct(e.anteil, 0) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
        (mc.hinweise.length ? '<ul class="hinweis">' + mc.hinweise.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '');
    } else h += rkVorschlagHtml() + '<p class="hinweis tt">Zieht je Lauf alle Parameter aus ihren Spannen (Tarif und Inflation korreliert), lässt Ereignisse mit ihrer Wahrscheinlichkeit eintreten und bewertet das feste Angebot mit Gleitklausel, Mengenbändern und Mindestmengen.</p>';
    h += '</div>';
    return h;
  };
  // Vorlagen ohne Werte (Nr. 106): Ohne Betrag oder Faktor wirkt ein Ereignis nicht und steht unter „Zu prüfen“
  var EREIGNIS_VORLAGEN = [
    { name: 'Fehler mit Folgekosten beim Kunden', wirkung: 'kosten' }, { name: 'Bandstillstand beim Kunden', wirkung: 'kosten' }, { name: 'Malus je Vorfall', wirkung: 'malus' }, { name: 'Malus vom Monatsumsatz', wirkung: 'malusAnteil' }, { name: 'Längerer Anlauf', wirkung: 'personal' },
    { name: 'Mengeneinbruch', wirkung: 'menge' }, { name: 'Vorzeitige Kündigung mit Restbuchwert', wirkung: 'kosten' }, { name: 'Ausfall eines Dienstleisters', wirkung: 'kosten' }];
  function ereignisNeu(v) {
    aendere(function (P) {
      var L, n = 1; P.risiko = P.risiko || {}; L = P.risiko.ereignisse = P.risiko.ereignisse || []; while (L.some(function (e) { return e.id === 'e' + n; })) n++;
      L.push(Object.assign({ id: 'e' + n, name: v.name, wahrscheinlichkeit: 0.1, wirkung: v.wirkung }, Object.assign({}, EREIGNIS_WERTE[v.wirkung])));
    }, 'Ereignis ' + v.name + ' angelegt');
    S.fokusNach = 'risiko.ereignisse.' + (S.P.risiko.ereignisse.length - 1) + '.wahrscheinlichkeit'; zeichne();
  }
  // Werte einer neuen Vorlage je Wirkung, ohne Wirkung auf das Ergebnis
  var EREIGNIS_WERTE = { kosten: { betrag: 0 }, malus: { betrag: 0, anzahl: 12 }, malusAnteil: { satz: 0, anzahl: 3 }, menge: { faktor: 1 }, personal: { faktor: 1 } };
  function ereignisLeer(e) {
    if (e.wirkung === 'kosten') return !e.betrag;
    if (e.wirkung === 'malus') return !e.betrag || !e.anzahl;
    return e.wirkung === 'malusAnteil' ? !e.satz || !e.anzahl : e.faktor === 1;
  }
  function ereignisWert(e, b) {
    if (e.wirkung === 'kosten' || e.wirkung === 'malus') return eingabe(b.concat('betrag'), 'euro', { klasse: 'zelle', label: e.wirkung === 'malus' ? 'Betrag je Vorfall' : 'Betrag je Jahr', dez: 0 });
    if (e.wirkung === 'malusAnteil') return eingabe(b.concat('satz'), 'pct', { klasse: 'zelle', label: 'Anteil am Monatsumsatz' });
    return eingabe(b.concat('faktor'), 'zahl', { klasse: 'zelle', label: 'Faktor', platzhalter: 'z. B. 0,8' });
  }
  function ereignisAnzahl(e, b) {
    if (e.wirkung !== 'malus' && e.wirkung !== 'malusAnteil') return '<span class="dim">–</span>';
    return eingabe(b.concat('anzahl'), 'zahl', { klasse: 'zelle', label: e.wirkung === 'malus' ? 'Vorfälle je Jahr' : 'Betroffene Monate je Jahr' });
  }
  Object.assign(AKTIONEN, {
    'rk-setzen': function (t) {
      var id = t.getAttribute('data-id'), p = rkDaten().pr.params.filter(function (x) { return x.id === id; })[0]; if (!p) return;
      aendere(function (P) { P.risiko = P.risiko || {}; (P.risiko.parameter = P.risiko.parameter || []).push({ id: id, lo: p.lo, hi: p.hi, quelle: 'projekt' }); }, 'Spanne ' + p.label + ' angepasst');
    },
    'rk-vorschlag': function (t) {
      var id = t.getAttribute('data-id');
      aendere(function (P) { P.risiko.parameter = P.risiko.parameter.filter(function (x) { return x.id !== id; }); if (!P.risiko.parameter.length) delete P.risiko.parameter; if (!Object.keys(P.risiko).length) delete P.risiko; }, 'Spanne zurück auf den Vorschlag');
    },
    'ev-neu': function () {
      aendere(function (P) {
        P.risiko = P.risiko || {}; var L = P.risiko.ereignisse = P.risiko.ereignisse || [], n = 1;
        while (L.some(function (e) { return e.id === 'e' + n; })) n++;
        L.push({ id: 'e' + n, name: 'Neues Ereignis', wahrscheinlichkeit: 0.1, wirkung: 'kosten', betrag: 0 });
      }, 'Ereignis angelegt');
    },
    'ev-weg': function (t) {
      var k = +t.getAttribute('data-k');
      aendere(function (P) { P.risiko.ereignisse.splice(k, 1); if (!P.risiko.ereignisse.length) delete P.risiko.ereignisse; if (!Object.keys(P.risiko).length) delete P.risiko; }, 'Ereignis gelöscht');
    },
    'mc-rechnen': function (t) {
      t.disabled = true; t.textContent = 'rechnet …';
      var key = rkSchluessel(S.P), o = { n: 2000, seed: 4711 };
      mcRechne(S.P, o, function (r) { S.mc = { key: key, r: r }; if (S.P && rkSchluessel(S.P) === key) untergrenzeMerken(r); else zeichne(); });
    },
    'rk-kalibrieren': function (t) {
      t.disabled = true; t.textContent = 'rechnet …';
      var key = rkSchluessel(S.P);
      mcRechne(S.P, { n: 2000, seed: 4711 }, function (k) { S.rkKal = { key: key, k: k }; zeichne(); }, 'kalibriere');
    },
    'rk-uebernehmen': function () {
      var k = rkKalibrierung(); if (!k || typeof k.satz !== 'number') return;
      aendere(function (P) {
        P.saetze = P.saetze || {}; P.saetze.standard = P.saetze.standard || {}; P.saetze.standard.risiko = k.satz;
        P.risiko = P.risiko || {}; P.risiko.vorschlag = vorschlagDaten(k, true); if (k.mc && k.konvergiert) P.preisuntergrenze = untergrenzeDaten(k.mc);
      }, 'Risikosatz aus der Simulation übernommen: ' + pct(k.bisher, 2) + ' → ' + pct(k.satz, 2));
      // Die letzte Runde der Kalibrierung ist die Simulation beim übernommenen Satz
      if (k.mc && k.konvergiert) { var key = rkSchluessel(S.P); S.mc = { key: key, r: k.mc }; S.rkKal = { key: key, k: k }; }
    },
    'rk-behalten': function () {
      var k = rkKalibrierung(); if (!k || typeof k.satz !== 'number') return;
      aendere(function (P) { P.risiko = P.risiko || {}; P.risiko.vorschlag = vorschlagDaten(k, false); }, 'Risikosatz-Vorschlag ' + pct(k.satz, 2) + ' festgehalten, Satz ' + pct(k.bisher, 2) + ' behalten');
    }
  });
  function rkKalibrierung() { return S.rkKal && S.rkKal.key === rkSchluessel(S.P) ? S.rkKal.k : null; }
  function vorschlagDaten(k, uebernommen) {
    var rp = k.mc ? k.mc.risikopruefung : null, v = { satz: k.satz, bisher: k.bisher, datum: heute(), uebernommen: uebernommen };
    if (rp && typeof rp.puffer === 'number') v.betrag = Math.round(rp.puffer);
    if (rp) { v.sicherheit = rp.sicherheit; v.grundlage = rp.grundlage; }
    if (k.mc) { v.laeufe = k.mc.n; v.seed = k.mc.seed; }
    return v;
  }
  // Vorschlag des Risikosatzes (Nr. 31): rechnen, übernehmen oder mit Begründung behalten
  function rkVorschlagHtml() {
    var k = rkKalibrierung(), vs = (S.P.risiko || {}).vorschlag, R = S.R, akt = R && !R.gesperrt ? K.saetze(S.P, 'standard', R.jahre[0]).risiko : null, h = '<h3 style="margin-top:12px">Risikosatz aus der Simulation</h3>';
    if (k && typeof k.satz === 'number') {
      var gleich = typeof akt === 'number' && Math.abs(akt - k.satz) < 0.00005;
      h += '<div class="rk-vs"><p>Vorschlag: <b>' + pct(k.satz, 2) + '</b> Standard-Risikosatz' + (gleich ? ' (entspricht dem Angebot)' : ' statt ' + pct(k.bisher, 2)) +
        (k.mc ? ' · Risikobetrag ' + euro(k.mc.risikopruefung.risikoBetrag) + ' deckt den nötigen Betrag ' + euro(k.mc.risikopruefung.puffer) + ' bei ' + pct(k.mc.risikopruefung.sicherheit, 0) + ' Sicherheit' : '') +
        ' · ' + (k.konvergiert ? 'in ' + k.runden.length + ' Runde' + (k.runden.length === 1 ? '' : 'n') + ' bestätigt' : esc(k.grund || 'nicht bestätigt')) + '.</p>' +
        (k.runden.length > 1 ? '<p class="hinweis">Der nötige Betrag steigt mit dem Satz (' + k.runden.map(function (x) { return pct(x.satz, 2); }).join(' → ') + '): höhere Preise, im festen Angebot etwas mehr Streuung.</p>' : '') +
        (k.mc && k.mc.risikopruefung.grundlage !== 'nachkalkulation' ? '<p class="hinweis">Grundlage sind angenommene Spannen, nicht die Nachkalkulation: Der Vorschlag gilt „bei diesen Annahmen“.</p>' : '') +
        (gleich ? '' : '<div class="aktionen"><button type="button" class="btn prim" data-act="rk-uebernehmen">Übernehmen</button><button type="button" class="btn" data-act="rk-behalten">Satz behalten und begründen</button></div>') + '</div>';
    } else if (k) h += '<p class="hinweis">Kein Vorschlag: ' + esc(k.grund || '') + '</p>';
    else h += '<p class="hinweis tt">Rechnet die Simulation beim jeweils vorgeschlagenen Satz erneut, bis der Satz den nötigen Risikobetrag deckt (meist 3–4 Runden, einige Sekunden). Höherer Satz heißt höhere Preise und damit im festen Angebot etwas mehr Streuung.</p>' +
      '<div class="aktionen"><button type="button" class="btn" data-act="rk-kalibrieren">Risikosatz vorschlagen</button></div>';
    if (vs) {
      var weicht = typeof akt === 'number' && Math.abs(akt - vs.satz) >= 0.00005;
      h += '<p class="hinweis">Festgehalten: Vorschlag ' + pct(vs.satz, 2) + (vs.datum ? ' vom ' + datumDe(vs.datum) : '') + (vs.uebernommen ? ', übernommen' : ', nicht übernommen') +
        (weicht ? '. Der Standard-Risikosatz im Angebot ist ' + pct(akt, 2) + '.' : '.') + ' Nach Änderungen an der Kalkulation neu vorschlagen.</p>';
      if (weicht || vs.begruendung) h += '<div class="felder">' + feld(['risiko', 'vorschlag', 'begruendung'], 'Begründung der Abweichung vom Vorschlag', 'text', { breit: true, platzhalter: weicht ? 'Begründung fehlt' : '' }) + '</div>';
    }
    return h;
  }
  // Simulation im Hintergrund (Web Worker aus den eingebetteten Skripten von Kern, Risiko und Monte-Carlo): 2.000 Läufe dauern
  // je nach Projekt 1–5 s und sollen die Oberfläche nicht anhalten. Ohne Worker (alter Browser, Richtlinie) wie bisher im Hauptfaden.
  var MC_WORKER = null;
  function mcWorker() {
    if (MC_WORKER !== null) return MC_WORKER;
    try {
      var quelle = ['js-staffel', 'js-kostenz', 'js-km', 'js-kern', 'js-risiko', 'js-mc'].map(function (id) { return document.getElementById(id).textContent; }).join('\n;\n') +
        '\n;self.onmessage = function (e) { var r; try { r = e.data.art === \'kalibriere\' ? self.PZKALKMC.kalibriereRisikosatz(e.data.P, e.data.o) : self.PZKALKMC.simuliere(e.data.P, null, e.data.o); } catch (x) { r = { gesperrt: true, fehler: [String(x && x.message || x)] }; } self.postMessage({ nr: e.data.nr, r: r }); };';
      MC_WORKER = new Worker(URL.createObjectURL(new Blob([quelle], { type: 'text/javascript' })));
    } catch (e) { MC_WORKER = false; }
    return MC_WORKER;
  }
  var MC_NR = 0;
  function mcSofort(P, o, fertig, art) {
    setTimeout(function () { var r; try { r = art === 'kalibriere' ? MC.kalibriereRisikosatz(P, o) : MC.simuliere(P, null, o); } catch (e) { r = { gesperrt: true, fehler: [e.message] }; } fertig(r); }, 20);
  }
  // Aufträge warten je Nummer auf ihr Ergebnis; Simulation und Vorschlag können gleichzeitig laufen. Fällt der Worker aus, rechnen
  // die offenen Aufträge im Hauptfaden.
  var MC_WARTET = {};
  function mcRechne(P, o, fertig, art) {
    var w = mcWorker(), nr = ++MC_NR, kopieP = JSON.parse(JSON.stringify(P)), anzeige = ARBEIT.an(art === 'kalibriere' ? 'Risikosatz wird ermittelt' : 'Simulation rechnet'), danach = fertig;
    fertig = function (r) { anzeige.aus(); danach(r); };
    if (!w) { mcSofort(kopieP, o, fertig, art); return; }
    MC_WARTET[nr] = { P: kopieP, o: o, fertig: fertig, art: art };
    w.onmessage = function (e) { var a = e.data && MC_WARTET[e.data.nr]; if (a) { delete MC_WARTET[e.data.nr]; a.fertig(e.data.r); } };
    w.onerror = function (e) {
      if (e && e.preventDefault) e.preventDefault(); MC_WORKER = false;
      var offen = MC_WARTET; MC_WARTET = {};
      Object.keys(offen).forEach(function (k) { var a = offen[k]; mcSofort(a.P, a.o, a.fertig, a.art); });
    };
    w.postMessage({ nr: nr, P: kopieP, o: o, art: art || 'simuliere' });
  }

  // Wirkung eines Ereignisses gewechselt: Faktor bzw. Betrag passt nicht mehr
  NACH_AENDERUNG.ereignis = function (P, p, v) {
    var e = hole(P, pfad(p).slice(0, -1)); if (!e) return;
    var soll = Object.assign({}, EREIGNIS_WERTE[v], v === 'menge' || v === 'personal' ? { faktor: 0.9 } : null);
    ['faktor', 'betrag', 'satz', 'anzahl'].forEach(function (k) { if (!(k in soll)) delete e[k]; else if (e[k] === undefined) e[k] = soll[k]; });
    if (v !== 'menge') delete e.preise;
  };

  // ───── Varianten & Verhandlung ─────
  var HEBEL = [
    { id: 'menge', label: 'Mengen', art: 'faktor', erkl: 'alle Planmengen; Kosten bleiben, die Preise je Einheit passen sich an' },
    { id: 'personal', label: 'Personalbedarf', art: 'faktor', erkl: 'FTE und Stunden des direkten Personals' },
    { id: 'tarif', label: 'Tarif', art: 'faktor', erkl: 'Stundenlohn aller Lohngruppen' },
    { id: 'miete', label: 'Miete', art: 'faktor', erkl: 'Monatspreise der Flächen' },
    { id: 'inflation', label: 'Inflation', art: 'delta', erkl: 'Prozentpunkte je Jahr' },
    { id: 'gewinn', label: 'Gewinnsatz (Standard)', art: 'satz', erkl: 'leer: unverändert' },
    { id: 'verhandlung', label: 'Verhandlungsaufschlag (Standard)', art: 'satz', erkl: 'leer: unverändert' }
  ];
  function vrMal(m, f) {
    if (typeof m === 'number') return m * f;
    if (m && typeof m === 'object') { var o = {}; Object.keys(m).forEach(function (k) { o[k] = typeof m[k] === 'number' ? m[k] * f : m[k]; }); return o; }
    return m;
  }
  function vrPlus(m, d, j0) {
    if (typeof m === 'number') return m + d;
    if (m && typeof m === 'object') { var o = {}; Object.keys(m).forEach(function (k) { o[k] = typeof m[k] === 'number' ? m[k] + d : m[k]; }); return o; }
    var x = {}; x[j0] = d; return x;
  }
  function wendeHebel(Q, h) {
    var f = function (k) { return istZahl(h[k]) ? h[k] : 1; };
    if (f('menge') !== 1) (Q.preise || []).forEach(function (p) { if (p.mengen !== undefined && p.mengen !== null) p.mengen = vrMal(p.mengen, f('menge')); });
    if (f('personal') !== 1) (Q.personal || []).forEach(function (x) { ['fteNetto', 'fteBrutto', 'stunden'].forEach(function (k) { if (x[k] !== undefined) x[k] = vrMal(x[k], f('personal')); }); });
    if (f('tarif') !== 1 && Q.lohn && Q.lohn.tarif) Object.keys(Q.lohn.tarif).forEach(function (lg) { Q.lohn.tarif[lg] = vrMal(Q.lohn.tarif[lg], f('tarif')); });
    if (f('miete') !== 1) (Q.positionen || []).forEach(function (x) { if (x.block === 'miete' && istZahl(x.preisMonat)) x.preisMonat *= f('miete'); });
    if (istZahl(h.inflation) && h.inflation) { Q.kalender = Q.kalender || {}; Q.kalender.inflation = vrPlus(Q.kalender.inflation, h.inflation, parseInt(String(Q.zeitraum.sop).slice(0, 4), 10)); }
    ['gewinn', 'verhandlung'].forEach(function (k) { if (istZahl(h[k])) { Q.saetze = Q.saetze || {}; Q.saetze.standard = Q.saetze.standard || {}; Q.saetze.standard[k] = h[k]; } });
    return Q;
  }
  function hebelText(h) {
    return HEBEL.filter(function (x) { return istZahl(h[x.id]) && !(x.art === 'faktor' && h[x.id] === 1) && !(x.art === 'delta' && !h[x.id]); }).map(function (x) {
      return x.label + ' ' + (x.art === 'faktor' ? rkWert('faktor', h[x.id], true) : x.art === 'delta' ? rkWert('delta', h[x.id]) : pct(h[x.id], 1));
    }).join(', ') || 'ohne Änderung';
  }
  function vrHebel() { S.hebel = S.hebel || { name: '' }; return S.hebel; }
  ANSICHTEN.varianten = function () {
    var P = S.P, H = vrHebel();
    var h = ansichtKopf(REG_BY.varianten, 'Hebel setzen, als Variante sichern und vergleichen; der Arbeitsstand bleibt unverändert, bis eine Variante übernommen wird.');
    if (!ok()) return h + '<div class="card"><p class="leer-text">Die Kalkulation ist gesperrt; erst die Fehler in den Prüfungen beheben.</p></div>';
    // Verhandlungsspielraum
    var R = S.R, U = R.ueberleitung, L = R.laufzeitumsatz, ziel = U.zielWirksam, f = freigabeJetzt();
    h += '<div class="card"><h3>Verhandlungsspielraum</h3><div class="felder eng">' + anzeige('Angebot (Laufzeitumsatz)', euro(L.angebot), { erkl: 'EBITA ' + pct(U.marge) }) +
      anzeige('Walkaway (Preis ohne Verhandlungsaufschlag)', euro(L.walkaway), { erkl: 'EBITA ' + pct(U.margeWalkaway) + ' · GP ' + pct(U.gpMargeWalkaway) }) + anzeige('Spielraum', euro(L.angebot - L.walkaway), { erkl: pct(L.angebot ? (L.angebot - L.walkaway) / L.angebot : null) + ' vom Angebot' }) +
      anzeige('Ziel-EBITA-Marge', istZahl(ziel) ? pct(ziel) : '–', { erkl: istZahl(ziel) && U.marge !== null ? 'Abstand ' + pct(U.marge - ziel) : 'nicht gesetzt' }) +
      anzeige('Freigabe heute', esc(FREIGABE[f.stufe] || f.stufe), { erkl: esc(f.grund) }) + '</div>' +
      '<p class="hinweis">Nachlässe bis zum Walkaway kosten den Verhandlungsaufschlag, nicht die Marge. Darunter: Preis von Hand mit Begründung; die Überleitung stuft die Freigabe ein (Vertriebsleitung, solange die Ziel-EBITA-Marge hält). Die Preisuntergrenze je Baustein zeigt die Simulation unter ' + schritt('risiko') + '.</p></div>';
    // Hebel
    var Q0 = kopie(P); delete Q0.varianten; delete Q0.staende; delete Q0.ergebnis; delete Q0.pruefvermerke;
    var Q = wendeHebel(Q0, H), RQ = K.rechne(Q), k0 = V.kennzahlen(R), kq = RQ.gesperrt ? null : V.kennzahlen(RQ);
    h += '<div class="card"><h3>Hebel</h3><div class="felder eng">' + HEBEL.map(function (x) {
      var v = H[x.id], wert = istZahl(v) ? (x.art === 'faktor' ? zeigWert(Math.round((v - 1) * 1e6) / 1e4, 'zahl') : zeigWert(v, 'pct')) : '';
      return '<div class="feld"><div class="lk"><label for="hb-' + x.id + '">' + esc(x.label) + '</label>' + tipp('erk-hb-' + x.id, esc(x.erkl), x.label) + '</div><span class="einheit lang"><input type="text" inputmode="decimal" id="hb-' + x.id + '" aria-describedby="erk-hb-' + x.id + '" data-hebel="' + x.id + '" value="' + esc(wert) + '" placeholder="' + (x.art === 'satz' ? 'unverändert' : '0') + '" autocomplete="off"><span>' + (x.art === 'faktor' ? '± %' : x.art === 'delta' ? 'Pp.' : '%') + '</span></span></div>';
    }).join('') + '<div class="feld"><label for="hb-name">Name der Variante</label><input type="text" id="hb-name" data-hebel="name" value="' + esc(H.name || '') + '" placeholder="' + esc(hebelText(H)) + '" autocomplete="off"></div></div>' +
      '<div class="tw" style="margin-top:10px"><table class="tb"><thead><tr><th>Kennzahl</th><th class="z">Arbeitsstand</th><th class="z">mit den Hebeln</th><th class="z">Differenz</th></tr></thead><tbody>' +
      V.KENNZAHLEN.map(function (d) {
        var a = k0[d.id], b = kq ? kq[d.id] : null, fm = d.einheit === '%' ? function (x) { return pct(x); } : d.einheit === 'FTE' ? function (x) { return zahl(x, 2); } : euro;
        return '<tr><td>' + esc(d.label) + '</td><td class="z">' + fm(a) + '</td><td class="z">' + (kq ? fm(b) : '–') + '</td><td class="z">' + (kq && istZahl(a) && istZahl(b) ? (d.einheit === '%' ? ppVz(b - a) : d.einheit === 'FTE' ? zahl(b - a, 2) : euroVz(b - a)) : '–') + '</td></tr>';
      }).join('') + '</tbody></table></div>' + (RQ.gesperrt ? '<p class="hinweis red">Mit diesen Hebeln rechnet die Kalkulation nicht: ' + esc(RQ.fehler[0]) + '</p>' : '') +
      '<div class="aktionen" style="margin-top:10px"><button type="button" class="btn prim" data-act="vr-sichern"' + (RQ.gesperrt ? ' disabled' : '') + '>Als Variante sichern</button><button type="button" class="btn" data-act="vr-hebel-leer">Hebel zurücksetzen</button></div></div>';
    // Vergleich
    var VS = P.varianten || [];
    if (VS.length) {
      var C = V.vergleiche(P);
      h += '<div class="card"><h3>Vergleich</h3><div class="tw"><table class="tb"><thead><tr><th>Kennzahl</th>' + C.spalten.map(function (s, i) {
        var sub = i ? (VS[i - 1].hebel ? hebelText(VS[i - 1].hebel) : (s.eingaben || []).length + ' Änderungen') : '';
        return '<th class="z">' + esc(s.name) + (sub && sub !== s.name ? '<span class="sub">' + esc(sub) + '</span>' : '') + '</th>';
      }).join('') + '</tr></thead><tbody>' + C.zeilen.map(function (z) {
        var fm = z.einheit === '%' ? function (x) { return pct(x); } : z.einheit === 'FTE' ? function (x) { return zahl(x, 2); } : euro;
        return '<tr><td>' + esc(z.label) + '</td>' + z.werte.map(function (w, i) { return '<td class="z">' + (istZahl(w) ? fm(w) : '–') + (i && istZahl(w) && istZahl(z.werte[0]) && Math.abs(w - z.werte[0]) > 1e-9 ? '<small class="dim"> ' + (z.einheit === '%' ? ppVz(w - z.werte[0]) : z.einheit === 'FTE' ? zahl(w - z.werte[0], 2) : euroVz(w - z.werte[0])) + '</small>' : '') + '</td>'; }).join('') + '</tr>';
      }).join('') + '<tr><td></td><td></td>' + VS.map(function (v, i) {
        return '<td class="z"><button type="button" class="btn klein" data-act="vr-uebernehmen" data-k="' + i + '" title="Variante in den Arbeitsstand übernehmen">übernehmen</button> <button type="button" class="ib weg" data-act="vr-weg" data-k="' + i + '" aria-label="Variante ' + esc(v.name) + ' löschen">✕</button></td>';
      }).join('') + '</tr></tbody></table></div><p class="hinweis tt">Eine Variante speichert nur ihre Änderung gegenüber dem Arbeitsstand; ändert sich der Arbeitsstand, rechnet sie auf dem neuen Stand weiter.</p></div>';
    } else h += '<div class="card"><h3>Vergleich</h3><p class="leer-text">Noch keine Variante gesichert.</p></div>';
    return h;
  };
  document.addEventListener('change', function (e) {
    var el = e.target, k = el.getAttribute && el.getAttribute('data-hebel'); if (!k) return;
    var H = vrHebel(), d = HEBEL.filter(function (x) { return x.id === k; })[0];
    if (k === 'name') { H.name = el.value.trim(); return; }
    var v = liesZahl(el.value);
    if (v === null) delete H[k];
    else if (!istZahl(v)) { el.classList.add('fehl'); melde('„' + el.value + '“ ist keine Zahl'); return; }
    else H[k] = d.art === 'faktor' ? 1 + v / 100 : v / 100;
    zeichne();
  });
  Object.assign(AKTIONEN, {
    'vr-sichern': function () {
      var H = vrHebel(), h = kopie(H), name = H.name || hebelText(H); delete h.name;
      var v = V.variante(S.P, name, function (Q) { return wendeHebel(Q, h); });
      v.hebel = h;
      if (aendere(function (P) { (P.varianten = P.varianten || []).push(v); }, 'Variante „' + name + '“ gesichert')) { S.hebel = { name: '' }; melde('Variante „' + name + '“ gesichert'); }
    },
    'vr-hebel-leer': function () { S.hebel = { name: '' }; zeichne(); },
    'vr-weg': function (t) { var k = +t.getAttribute('data-k'); aendere(function (P) { P.varianten.splice(k, 1); if (!P.varianten.length) delete P.varianten; }, 'Variante gelöscht'); },
    'vr-uebernehmen': function (t) {
      var k = +t.getAttribute('data-k'), v = S.P.varianten[k];
      frage('Variante übernehmen?', '<p>„' + esc(v.name) + '“ wird der neue Arbeitsstand. Varianten und Stände bleiben; Rückgängig geht.</p>', [{ wert: true, text: 'Übernehmen', prim: true }, { wert: null, text: 'Abbrechen' }]).then(function (w) {
        if (!w) return;
        aendere(function (P) { var N = V.projektDerVariante(P, v); Object.keys(P).forEach(function (x) { if (x !== 'varianten' && x !== 'staende' && x !== 'ergebnis') delete P[x]; }); Object.keys(N).forEach(function (x) { P[x] = N[x]; }); }, 'Variante „' + v.name + '“ übernommen');
      });
    }
  });
