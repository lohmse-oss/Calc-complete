  // ───── Regiesätze je Rolle und Tagesart in der Angebotsunterlage (ENTSCHEIDUNGEN Nr. 109; src/regiesaetze.js) ─────
  // Gezeigt nur auf Wunsch: Nicht jeder Kunde fragt danach, und die Sätze legen den Stundenpreis offen.
  var REGIE = window.PZKALKRS;
  function rsWahl(R) {
    var an = S.rsJahr || ''; if (an && an !== 'lz' && R.jahre.indexOf(+an) < 0) an = S.rsJahr = '';
    return '<div class="feld"><label for="ang-regie">Regiesätze je Rolle</label><select id="ang-regie" data-angr="1">' + [['', 'nicht zeigen'], ['lz', 'Mittel der Laufzeit']].concat(R.jahre.map(function (j) { return [String(j), String(j)]; })).map(function (w) {
      return '<option value="' + w[0] + '"' + (w[0] === an ? ' selected' : '') + '>' + w[1] + '</option>'; }).join('') + '</select></div>';
  }
  function rsEingaben(R, st) {
    if (!R || R.gesperrt) return '';
    return rsWahl(R) + (S.rsJahr && !st ? feld('abruf.ueberstunden', 'Überstundenzuschlag', 'pct', { platzhalter: zeigWert(REGIE.UEBERSTUNDEN, 'pct'), erkl: 'kommt zum Zuschlag der Tagesart hinzu' }) : '');
  }
  function rsZelle(v) { return '<td class="z">' + (v === null ? '<span class="amber" title="Zuschlagssatz fehlt">fehlt</span>' : euro(v, 2)) + '</td>'; }
  function rsZeilen(z) {
    var art = function (f) { return REGIE.TAGESARTEN.map(function (t) { return rsZelle(z[f][t[0]]); }).join(''); };
    return '<tr data-rs="' + esc(z.id) + '"><td class="name">' + esc(z.name) + '</td><td>normal</td>' + art('normal') + '</tr><tr><td></td><td>Überstunde</td>' + art('ueber') + '</tr>';
  }
  function rsKarte(EP, R) {
    if (!S.rsJahr || !R || R.gesperrt) return '';
    var T = REGIE.tabelle(EP, R, S.rsJahr); if (!T.zeilen.length) return '';
    return '<h3 style="margin-top:12px">Regiesätze je Stunde' + (S.rsJahr === 'lz' ? '' : ' ' + esc(S.rsJahr)) + '</h3><p class="hinweis tt no-print">Stundenkosten der Rolle mit dem Zuschlag der Tagesart, Gemeinkosten und den Zuschlägen des Personals, wie bei Abrufstunden. Indirektes Personal ohne Gemeinkostenzuschlag.</p>' +
      (T.fehlt.length ? '<p class="no-print" id="rs-fehlt"><span class="chip gelb">Zu prüfen</span> Zuschlagssatz fehlt: ' + esc(T.fehlt.join(', ')) + '. <button type="button" class="btn klein" data-go="kalender">Zuschläge eintragen</button></p>' : '') +
      '<div class="tw"><table class="tb" id="rs-tabelle"><thead><tr><th>Rolle</th><th>Stunde</th>' + REGIE.TAGESARTEN.map(function (t) { return '<th class="z">' + t[1] + '</th>'; }).join('') + '</tr></thead><tbody>' + T.zeilen.map(rsZeilen).join('') + '</tbody></table></div>';
  }
  // Zeilen für die Preisanlage als CSV
  function rsCsv(EP, R) {
    if (!S.rsJahr || !R || R.gesperrt) return [];
    var z = [[], ['', 'Regiesätze je Stunde ' + (S.rsJahr === 'lz' ? '(Mittel der Laufzeit)' : S.rsJahr), 'Stunde'].concat(REGIE.TAGESARTEN.map(function (t) { return t[1]; }))];
    REGIE.tabelle(EP, R, S.rsJahr).zeilen.forEach(function (x) {
      [['normal', 'normal'], ['ueber', 'Überstunde']].forEach(function (f) { z.push(['', x.name, f[1]].concat(REGIE.TAGESARTEN.map(function (t) { var v = x[f[0]][t[0]]; return v === null ? 'fehlt' : Math.round(v * 100) / 100; }))); });
    });
    return z;
  }
  document.addEventListener('change', function (e) { if (e.target.id === 'ang-regie') { S.rsJahr = e.target.value; zeichne(); } });
