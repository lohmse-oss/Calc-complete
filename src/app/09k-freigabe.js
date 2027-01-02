  // ───── Freigabestufe „Zu prüfen“ (Nr. 97, 101) ─────
  // Liegt ein Preis unter den Selbstkosten der letzten Simulation bei der gewählten Sicherheit oder in der Projektmappe ein Stand, der noch nicht übernommen ist,
  // reicht „regulär“ nicht: Die Stufe heißt „Zu prüfen“, bis die Prüfung mit Grund und Kürzel abgehakt ist. Gesperrt wird nichts. Die
  // höheren Stufen (Vertriebsleitung, Geschäftsführung, gesperrt) bleiben und nennen den offenen Punkt mit.
  function untergrenzeDaten(mc) {
    var o = { datum: heute(), sicherheit: mc.sicherheit, laeufe: mc.n, preise: {}, selbstkosten: {} }, noetig = (mc.risikopruefung || {}).noetigerRisikosatz;
    if (istZahl(noetig)) o.risikosatzNoetig = noetig;
    mc.preise.forEach(function (p) { if (istZahl(p.preisuntergrenze)) o.preise[p.id] = p.preisuntergrenze; if (istZahl(p.selbstkostenBeiSicherheit)) o.selbstkosten[p.id] = p.selbstkostenBeiSicherheit; });
    return o;
  }
  // Ergebnis der Simulation mit der Kalkulation speichern: Die Prüfung gilt auch nach dem Schließen und Öffnen der Datei
  function untergrenzeMerken(mc) {
    var neu = mc && !mc.gesperrt && mc.preise ? untergrenzeDaten(mc) : null;
    if (!neu || JSON.stringify(neu) === JSON.stringify(S.P.preisuntergrenze)) { zeichne(); return; }
    aendere(function (P) { P.preisuntergrenze = neu; }, 'Simulation gerechnet');
  }
  // „Zu prüfen“ erst unter den Selbstkosten (Nr. 101). Ein zu kleiner Risikozuschlag drückt alle Preise gleich und steht deshalb einmal je
  // Projekt da, ohne die Stufe zu ändern; liegt schon ein Vorschlag zum Risikosatz vor, meldet das die Prüfung zu Nr. 31.
  function untergrenzePruefung(P, R, add) {
    var G = P.preisuntergrenze; if (!G || !R || R.gesperrt) return;
    var sk = G.selbstkosten || {}, sicher = pct(G.sicherheit, 0) + ' Sicherheit';
    var L = R.kostentraeger.filter(function (p) { var v = MC.mittlererPreis(p); return p.imLaufzeitumsatz && istZahl(sk[p.id]) && istZahl(v) && v < sk[p.id] - 1e-9; });
    if (L.length) add('gelb', 'Preis unter den Selbstkosten der Simulation (' + sicher + '): ' + L.slice(0, 3).map(function (p) { return p.name || p.id; }).join(', ') +
      (L.length > 3 ? ' (+' + (L.length - 3) + ' weitere)' : ''), 'risiko', 'Freigabe prüfen', { freigabe: true });
    var satz = K.saetze(P, 'standard', R.jahre[0]).risiko, v = (P.risiko || {}).vorschlag;
    if (istZahl(G.risikosatzNoetig) && G.risikosatzNoetig > satz + 0.00005 && !(v && istZahl(v.satz)))
      add('gelb', 'Risikosatz ' + pct(satz, 1) + ' reicht für ' + sicher + ' nicht; nötig sind ' + pct(G.risikosatzNoetig, 1), 'risiko', 'Regel', { feld: 'saetze.standard.risiko' });
  }
  // Menge wahrscheinlich vertippt (Nr. 119): mindestens das Zehnfache oder höchstens ein Zehntel der übernommenen Menge, ohne übernommene
  // Menge das Hundertfache zwischen zwei Jahren. Die Eingabe bleibt führend, die Freigabe braucht aber eine Begründung
  function mengeJahr(m, j) { var v = m && typeof m === 'object' ? m[j] : m; return istZahl(v) && v > 0 ? v : null; }
  function weitWeg(a, b, faktor) { return a !== null && b !== null && (a / b >= faktor || b / a >= faktor); }
  function mengenSprung(p, jahre) {
    var g = p.abgleich && p.abgleich.werte ? p.abgleich.werte.mengen : null, vor = null, treffer = null;
    if (p.uebersteuert && p.uebersteuert.mengen) return null;
    jahre.forEach(function (j) {
      var v = mengeJahr(p.mengen, j), soll = mengeJahr(g, j), ref = soll !== null ? soll : vor;
      if (!treffer && weitWeg(v, ref, soll !== null ? 10 : 100)) treffer = (p.name || p.id) + ' ' + j + ': ' + zahl(v, 0) + ' statt ' + zahl(ref, 0) + (soll !== null ? '' : ' im Vorjahr');
      if (v !== null) vor = v;
    });
    return treffer;
  }
  function mengenPruefung(P, R, add) {
    if (!R || !R.jahre) return;
    (P.preise || []).forEach(function (p, i) {
      var t = mengenSprung(p, R.jahre);
      if (t) add('gelb', 'Menge wahrscheinlich vertippt: ' + t, 'preise', 'Freigabe prüfen', { feld: 'preise.' + i + '.mengen', sel: p.id, freigabe: true });
    });
  }
  // Gleiche Kosten mehrfach angelegt (Nr. 123): Name, Preis, Menge, Zeitraum und Zuordnung stimmen überein. Angaben, die den Zweck nicht
  // unterscheiden (Nutzungsdauer, Zinsen, Zuschläge), zählen nicht mit; Positionen aus den Werkzeugen haben eine eigene Kennung
  var DOPPELT_OHNE = ['id', 'name', 'nutzungsdauer', 'zinsen', 'verwertung', 'restwert', 'saetze', 'richtwert', 'abgleich', 'uebersteuert'];
  var DOPPELT_LISTEN = [['capex', 'preis', 'capex'], ['positionen', 'preisMonat', null], ['overhead', 'jahresgehalt', 'overhead']];
  function kostenGleich(x) {
    var o = {}; Object.keys(x).sort().forEach(function (k) { if (DOPPELT_OHNE.indexOf(k) < 0 && x[k] !== null && x[k] !== undefined) o[k] = x[k]; });
    return String(x.name || '').trim().toLowerCase() + '|' + JSON.stringify(o);
  }
  function mengeNull(m) { return m === 0 || (!!m && typeof m === 'object' && Object.keys(m).every(function (j) { return !m[j]; })); }
  function doppeltPruefung(P, add) {
    DOPPELT_LISTEN.forEach(function (d) {
      var je = {};
      (P[d[0]] || []).forEach(function (x) { if (String(x.name || '').trim() && x[d[1]] > 0 && !mengeNull(x.menge)) { var k = kostenGleich(x); (je[k] = je[k] || []).push(x); } });
      Object.keys(je).forEach(function (k) {
        var L = je[k]; if (L.length < 2) return;
        add('gelb', 'Wahrscheinlich doppelt: „' + L[0].name + '“ steht ' + L.length + '-mal mit gleichem Preis und gleicher Menge da. Überzählige Zeilen löschen oder die Namen unterscheiden', d[2] || ansichtVon(L[1]), 'Freigabe prüfen',
          Object.assign(ortPosition(L[1].id, 'name'), { freigabe: true }));
      });
    });
  }
  // Offene und begründete Punkte der Freigabe
  function freigabePunkte() {
    return { offen: (S.pruef || []).filter(function (c) { return c.freigabe; }), begruendet: (S.geprueft || []).filter(function (x) { return x.b.freigabe; }) };
  }
  function begruendungText(L) { return L.map(function (x) { return x.b.text + ' – begründet: ' + x.v.grund + ' (' + x.v.von + ')'; }).join('; '); }
  function freigabeJetzt() {
    var f = S.R.ueberleitung.freigabe, p = freigabePunkte(), text = p.offen.map(function (c) { return c.text; }).join('; ');
    if (text) return f.stufe === 'regulaer' ? { stufe: 'pruefen', grund: text } : { stufe: f.stufe, grund: f.grund + '; ' + text };
    return p.begruendet.length ? { stufe: f.stufe, grund: f.grund + '; ' + begruendungText(p.begruendet) } : f;
  }
  // Für den eingefrorenen Stand: dieselben Punkte als Text
  function freigabeFuerStand() {
    var p = freigabePunkte(), o = {};
    if (p.offen.length) o.offen = p.offen.map(function (c) { return c.text; });
    if (p.begruendet.length) o.begruendet = p.begruendet.map(function (x) { return { text: x.b.text, grund: x.v.grund, von: x.v.von }; });
    return o.offen || o.begruendet ? o : undefined;
  }
  // Ergebnis in die Mappe erst mit Begründung; „Abbrechen“ gibt nichts frei
  function mitBegruendung(tu) {
    var offen = freigabePunkte().offen;
    if (!offen.length) return tu();
    return new Promise(function (fertig) { hakDialog(offen, 'Zu prüfen: Begründung für die Freigabe', function (ja) { fertig(ja ? tu() : null); }); });
  }
