  // ───── Prüfungen abhaken (Nr. 65) ─────
  // „Zu prüfen“ und „Zur Kenntnis“ lassen sich mit Grund und Kürzel abhaken (Baustein src/pzt/pruefvermerke.js, derselbe wie im
  // Prozesszeitentool). Abgehakte Prüfungen zählen nicht mehr mit (S.pruef) und stehen unter „Geprüft“ (S.geprueft). Nicht abhakbar:
  // Fehler, die Freigabestufe (sie braucht eine zweite Person) und fehlende Begründungen (sie gehören ans Feld).
  var PV = window.PZVERMERKE;
  function pruefMeldung(c) {
    if (c.ampel === 'rot' || c.quelle === 'Freigabe' || /ohne Begründung/.test(c.text)) return null;
    return { stufe: c.ampel, text: c.text, ort: [c.reg, c.sel].map(function (x) { return x === undefined ? '' : String(x); }).join('|') };
  }
  function pruefenNeu() {
    var t = PV.teile(pruefungen(), S.P && S.P.pruefvermerke, pruefMeldung);
    S.pruef = t.offen; S.geprueft = t.geprueft; S.pruefFeld = feldKarte(S.pruef);
  }

  // Gleiche Prüfung an mehreren Einträgen: ab drei Stück eine aufklappbare Zeile
  var PZ_GRUPPE = 3;
  function pruefMuster(c) {
    var x = c.sel === undefined ? null : ['personal', 'overhead', 'capex', 'positionen', 'preise'].map(function (l) { return (S.P[l] || []).filter(function (y) { return y.id === c.sel; })[0]; }).filter(Boolean)[0];
    var name = x && (x.name || x.id), t = c.text.replace(/„[^“]*“/g, '„…“');
    return name ? t.split(name).join('…') : t;
  }
  function pruefListe(cs, kurz) {
    var nach = {}, key = cs.map(function (c) { return c.quelle + '|' + c.ampel + '|' + pruefMuster(c); });
    cs.forEach(function (c, i) { (nach[key[i]] = nach[key[i]] || []).push(c); });
    return '<div class="pl">' + cs.map(function (c, i) {
      var g = nach[key[i]];
      return g.length < PZ_GRUPPE ? pruefZeile(c, kurz) : g[0] === c ? pruefGruppe(g, key[i], kurz) : '';
    }).join('') + '</div>';
  }
  function pruefGruppe(g, k, kurz) {
    var m = pruefMuster(g[0]);
    return '<details class="pz-gruppe ' + g[0].ampel + '" data-pzg="' + esc(k) + '"' + (S.pzAuf && S.pzAuf[k] ? ' open' : '') + '><summary title="' + esc(m) + '"><b>' + g.length + ' ×</b> ' + esc(m) + '</summary>' +
      (pruefMeldung(g[0]) ? '<p>' + hakKnopf(g, 'Alle ' + g.length + ' abhaken') + '</p>' : '') + g.map(function (c) { return pruefZeile(c, kurz); }).join('') + '</details>';
  }
  document.addEventListener('toggle', function (e) {
    var k = e.target.getAttribute && e.target.getAttribute('data-pzg'); if (k === null || k === undefined) return;
    S.pzAuf = S.pzAuf || {}; S.pzAuf[k] = e.target.open;
  }, true);

  function hakKnopf(g, text) {
    if (!pruefMeldung(g[0])) return '';
    return '<button type="button" class="btn klein" data-act="pf-haken" data-i="' + g.map(function (c) { return S.pruef.indexOf(c); }).join(',') + '" title="Als geprüft vermerken, mit Grund und Kürzel" aria-label="' + esc(text + ': ' + kuerze(g[0].text, 80)) + '">' + text + '</button>';
  }
  function hakText(n) { return n + (n === 1 ? ' Prüfung' : ' Prüfungen'); }
  AKTIONEN['pf-haken'] = function (t) {
    var cs = t.getAttribute('data-i').split(',').map(function (i) { return S.pruef[+i]; }).filter(function (c) { return c && pruefMeldung(c); });
    if (cs.length) hakDialog(cs, hakText(cs.length) + ' abhaken');
  };
  // Grund und Kürzel erfragen und an die Prüfungen schreiben; danach(true | false), wenn der Dialog zu ist
  function hakDialog(cs, titelText, danach) {
    var d = $('#dlg');
    d.innerHTML = '<form method="dialog"><div class="dlg-k"><h3>' + esc(titelText) + '</h3><p>' + esc(cs[0].text) + (cs.length > 1 ? ' … und ' + (cs.length - 1) + ' weitere' : '') + '</p>' +
      '<div class="hak-felder"><label for="hak-grund">Grund</label><input type="text" id="hak-grund" maxlength="200" required pattern=".*\\S.*" autocomplete="off" placeholder="z. B. mit dem Kunden geklärt">' +
      '<label for="hak-kuerzel" title="Steht am Vermerk, zum Beispiel Ihre Initialen">Kürzel</label><input type="text" id="hak-kuerzel" maxlength="8" size="8" required pattern=".*[A-Za-z0-9].*" autocomplete="off" value="' + esc(MP.kuerzelLesen()) + '"></div>' +
      '<p class="hinweis" title="Ändern sich die Werte der Prüfung, ist sie wieder offen.">Gilt bis zur nächsten Änderung der Werte.</p></div>' +
      '<div class="dlg-f"><button type="button" class="btn" data-act="hak-zu">Abbrechen</button><button class="btn prim" value="ok">Abhaken</button></div></form>';
    d.onclose = function () {
      if (d.returnValue !== 'ok') { if (danach) danach(false); return; }
      var von = MP.kuerzelSetzen($('#hak-kuerzel').value), grund = $('#hak-grund').value;
      aendere(function (P) { P.pruefvermerke = PV.setze(P.pruefvermerke, cs.map(pruefMeldung), grund, von); }, hakText(cs.length) + ' abgehakt');
      melde(hakText(cs.length) + ' abgehakt');
      if (danach) danach(true);
    };
    d.returnValue = ''; d.showModal(); $('#hak-grund').focus();
  }
  AKTIONEN['hak-zu'] = function () { $('#dlg').close(); };
  AKTIONEN['pf-offen'] = function (t) {
    var x = (S.geprueft || [])[+t.getAttribute('data-i')]; if (!x) return;
    aendere(function (P) { P.pruefvermerke = PV.loese(P.pruefvermerke, x.v); if (!P.pruefvermerke.length) delete P.pruefvermerke; }, 'Prüfung wieder offen');
  };
  function geprueftKarte() {
    var L = S.geprueft || []; if (!L.length) return '';
    return '<details class="card klapp" data-pzg="geprueft"' + (S.pzAuf && S.pzAuf.geprueft ? ' open' : '') + '><summary><h3>Geprüft (' + L.length + ')</h3></summary><div class="pl">' + L.map(function (x, i) {
      return '<div class="pz"><span class="dot gruen"></span><div class="tx">' + esc(x.b.text) + '<small>' + esc(x.v.grund + ' · ' + x.v.von + ' · ' + MP.wann(Date.parse(x.v.zeit))) + '</small></div>' +
        '<div class="pz-akt"><button type="button" class="btn klein" data-act="pf-offen" data-i="' + i + '" aria-label="' + esc('Wieder öffnen: ' + kuerze(x.b.text, 80)) + '">Wieder öffnen</button></div></div>';
    }).join('') + '</div></details>';
  }
