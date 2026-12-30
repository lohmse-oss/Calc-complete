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
