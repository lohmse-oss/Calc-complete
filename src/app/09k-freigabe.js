  // ───── Freigabestufe „Zu prüfen“ (Nr. 97) ─────
  // Liegt ein Preis unter der Preisuntergrenze der letzten Simulation oder in der Projektmappe ein Stand, der noch nicht übernommen ist,
  // reicht „regulär“ nicht: Die Stufe heißt „Zu prüfen“, bis die Prüfung mit Grund und Kürzel abgehakt ist. Gesperrt wird nichts. Die
  // höheren Stufen (Vertriebsleitung, Geschäftsführung, gesperrt) bleiben und nennen den offenen Punkt mit.
  function untergrenzeDaten(mc) {
    var o = { datum: heute(), sicherheit: mc.sicherheit, laeufe: mc.n, preise: {} };
    mc.preise.forEach(function (p) { if (istZahl(p.preisuntergrenze)) o.preise[p.id] = p.preisuntergrenze; });
    return o;
  }
  // Ergebnis der Simulation mit der Kalkulation speichern: Die Prüfung gilt auch nach dem Schließen und Öffnen der Datei
  function untergrenzeMerken(mc) {
    var neu = mc && !mc.gesperrt && mc.preise ? untergrenzeDaten(mc) : null;
    if (!neu || JSON.stringify(neu) === JSON.stringify(S.P.preisuntergrenze)) { zeichne(); return; }
    aendere(function (P) { P.preisuntergrenze = neu; }, 'Simulation gerechnet');
  }
  function untergrenzePruefung(P, R, add) {
    var G = P.preisuntergrenze; if (!G || !G.preise || !R || R.gesperrt) return;
    var L = R.kostentraeger.filter(function (p) { var v = MC.mittlererPreis(p); return p.imLaufzeitumsatz && istZahl(G.preise[p.id]) && istZahl(v) && v < G.preise[p.id] - 1e-9; });
    if (!L.length) return;
    add('gelb', 'Preis unter der Preisuntergrenze der Simulation (' + pct(G.sicherheit, 0) + ' Sicherheit): ' + L.slice(0, 3).map(function (p) { return p.name || p.id; }).join(', ') +
      (L.length > 3 ? ' (+' + (L.length - 3) + ' weitere)' : ''), 'risiko', 'Freigabe prüfen', { freigabe: true });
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
