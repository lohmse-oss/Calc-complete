  /* Stammdaten je Gesellschaft (src/stammdaten.js): technisch vorgesehen, aber abgeschaltet (FUNKTIONEN.stammdaten in
   * 01-grundlagen.js, docs/OFFENE-PUNKTE.md). Eingeschaltet: Menü „Stammdaten laden …“ und „Stammdaten-Vorlage“, Dialog zum
   * Anwenden (leere Felder füllen oder alle überschreiben), Mietnebenkosten aus dem Referenzsatz, Richtwerte aus der Historie. */
  function stammMenue() {
    if (!FUNKTIONEN.stammdaten) return;
    if ($('[data-act="sd-laden"]', $('#dd-datei'))) return;
    $('#dd-import').insertAdjacentHTML('beforeend', '<button type="button" role="menuitem" data-act="sd-laden"><b>Stammdaten laden …</b><span>Sätze, Lohn und Kalender der Gesellschaft (.json)</span></button>');
    $('#dd-export').insertAdjacentHTML('beforeend', '<button type="button" role="menuitem" data-act="sd-vorlage"><b>Stammdaten-Vorlage</b><span>Werte dieses Projekts als Vorlage für das Controlling</span></button>');
  }
  function stammRichtwerte() {
    if (!FUNKTIONEN.stammdaten || !S.stamm || !ok()) return '';
    var rw = SD.richtwerte(S.R, S.stamm);
    return '<div class="card"><h3>Richtwerte früherer Angebote (' + esc(S.stamm.gesellschaft.name || S.stamm.gesellschaft.id) + ' ' + esc(S.stamm.stand) + ')</h3><div class="tw"><table class="tb"><thead><tr><th>Kennzahl</th><th class="z">dieses Angebot</th><th class="z">Minimum</th><th class="z">Median</th><th class="z">Maximum</th><th class="z">Angebote</th></tr></thead><tbody>' +
      rw.werte.map(function (w) { var d = V.KENNZAHLEN.filter(function (x) { return x.id === w.id; })[0], fm = d.einheit === '%' ? function (v) { return pct(v); } : euro;
        return '<tr><td>' + esc(w.label) + '</td><td class="z' + (w.lage && w.lage !== 'innerhalb' ? ' amber' : '') + '">' + fm(w.wert) + '</td><td class="z">' + fm(w.min) + '</td><td class="z">' + fm(w.median) + '</td><td class="z">' + fm(w.max) + '</td><td class="z">' + w.anzahl + '</td></tr>'; }).join('') +
      '</tbody></table></div>' + (rw.hinweise.length ? '<ul class="hinweis">' + rw.hinweise.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') + '</div>';
  }
  function stammLaden(text, name) {
    var S0; try { S0 = JSON.parse(text); } catch (e) { frage('Stammdaten nicht lesbar', '<p>' + esc(name) + ': kein JSON.</p>'); return; }
    var pr = SD.pruefe(S0);
    if (!pr.ok) { frage('Stammdaten fehlerhaft', '<ul>' + pr.fehler.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>'); return; }
    var A = SD.anwenden(S.P, S0), B = SD.anwenden(S.P, S0, { ueberschreiben: true });
    var html = '<p>' + esc((S0.gesellschaft.name || S0.gesellschaft.id) + ', Stand ' + S0.stand) + '</p>' +
      '<p><b>' + A.gesetzt.length + '</b> leere Felder werden gefüllt' + (A.gesetzt.length ? ': ' + esc(A.gesetzt.slice(0, 12).join(', ')) + (A.gesetzt.length > 12 ? ' …' : '') : '') + '.</p>' +
      (A.abweichend.length ? '<p><b>' + A.abweichend.length + '</b> Felder weichen im Projekt ab und bleiben, außer bei „Alle überschreiben“:</p><ul>' + A.abweichend.slice(0, 12).map(function (x) { return '<li>' + esc(x.label) + ': Projekt ' + esc(JSON.stringify(x.projekt)) + ', Stammdaten ' + esc(JSON.stringify(x.stamm)) + '</li>'; }).join('') + '</ul>' : '') +
      (A.hinweise.length ? '<ul class="hinweis">' + A.hinweise.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '');
    frage('Stammdaten anwenden', html, [{ wert: 'leer', text: 'Leere Felder füllen', prim: true }, { wert: 'alle', text: 'Alle überschreiben' }, { wert: null, text: 'Abbrechen' }]).then(function (w) {
      if (!w) return;
      var N = (w === 'alle' ? B : A).projekt; S.stamm = S0;
      aendere(function (P) { Object.keys(P).forEach(function (k) { delete P[k]; }); Object.keys(N).forEach(function (k) { P[k] = N[k]; }); }, 'Stammdaten ' + S0.stand + ' angewendet');
      melde('Stammdaten angewendet: ' + N.stammdatenStand);
    });
  }
  Object.assign(AKTIONEN, {
    'sd-laden': function () {
      if (!FUNKTIONEN.stammdaten) return;
      var i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
      i.onchange = function () { var f = i.files && i.files[0]; if (!f) return; var r = new FileReader(); r.onload = function () { stammLaden(String(r.result), f.name); }; r.readAsText(f); };
      i.click();
    },
    'sd-vorlage': function () {
      if (!FUNKTIONEN.stammdaten || !S.P) return;
      herunterladen(dateiName('Stammdaten-Vorlage', '.json'), JSON.stringify(SD.vorlage(S.P, { stand: new Date().toISOString().slice(0, 7) }), null, 1) + '\n', 'application/json');
    },
    'sd-nebenkosten': function () {
      var fl = liesZahl(($('#sd-flaeche') || {}).value);
      if (!istZahl(fl) || fl <= 0) { melde('Fläche in m² eingeben'); return; }
      var pos = SD.nebenkostenPosition(S.stamm, fl, { id: neueId('mi-nebenkosten-') });
      aendere(function (P) { (P.positionen = P.positionen || []).push(pos); }, 'Mietnebenkosten angelegt');
    }
  });
  ['miete'].forEach(function (b) {
    var orig = ANSICHTEN[b];
    ANSICHTEN[b] = function () {
      var h = orig();
      if (!FUNKTIONEN.stammdaten || !S.stamm) return h;
      var m = SD.mietnebenkosten(S.stamm); if (!m.posten.length) return h;
      return h + '<div class="card"><h3>Mietnebenkosten aus dem Referenzsatz</h3><p class="hinweis" style="margin-top:0">' + m.posten.map(function (x) { return esc(x.name) + ' ' + zahl(x.satz, 2); }).join(' · ') + ' = <b>' + zahl(m.summe, 2) + ' €/m² und Monat</b> (Stand ' + esc(S.stamm.stand) + ')</p>' +
        '<div class="felder eng"><div class="feld"><label for="sd-flaeche">Fläche</label><span class="einheit"><input type="text" inputmode="decimal" id="sd-flaeche" autocomplete="off"><span>m²</span></span></div></div>' +
        '<div class="aktionen" style="margin-top:8px"><button type="button" class="btn" data-act="sd-nebenkosten">Als Monatsposition anlegen</button></div></div>';
    };
  });
