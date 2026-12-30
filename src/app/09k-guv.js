  /* Plan-GuV je Vertragsjahr und Laufzeit mit Überleitung und Kontrollen (Nr. 75; src/plan-guv.js). */
  function guvTabelle(js, zeilen, kopf) {
    return '<div class="tw"><table class="tb guv"><thead><tr><th>' + kopf + '</th>' + js.map(function (j) { return '<th class="z">' + j + '</th>'; }).join('') + '<th class="z">Laufzeit</th></tr></thead><tbody>' + zeilen.map(function (z) {
      var wert = function (v) { return '<td class="z' + (z.art === 'summe' && v < 0 ? ' neg' : '') + '">' + (z.pct ? pct(v) : euro(v)) + '</td>'; };
      return '<tr class="' + (z.art === 'summe' ? 'sum' : z.art === 'info' || z.art === 'teil' ? 'neben' : '') + '" data-guv="' + (z.id || '') + '"><td>' + esc(z.text) + '</td>' + js.map(function (j) { return wert(z.je[j]); }).join('') + wert(z.summe) + '</tr>';
    }).join('') + '</tbody></table></div>';
  }
  function guvKarte(P, R) {
    var G = GV.guv(P, R), js = G.jahre, by = {}, Z = []; G.zeilen.forEach(function (z) { by[z.id] = z; });
    var quote = function (id, text) { var je = {}; js.forEach(function (j) { je[j] = by.umsatz.je[j] ? by[id].je[j] / by.umsatz.je[j] : null; }); return { id: id + '-marge', text: text, art: 'teil', pct: true, je: je, summe: by.umsatz.summe ? by[id].summe / by.umsatz.summe : null }; };
    G.zeilen.forEach(function (z) { Z.push(z); if (z.id === 'gp') Z.push(quote('gp', 'GP-Marge')); if (z.id === 'ebita') Z.push(quote('ebita', 'EBITA-Marge')); });
    var gut = G.kontrollen.every(function (k) { return k.ok; });
    return '<div class="card" id="guv-karte"><div class="card-kopf"><h3>Gewinn und Verlust je Jahr</h3><span class="chip ' + (gut ? 'ok' : 'rot') + '" title="' + esc(G.kontrollen.map(function (k) { return (k.ok ? '✓ ' : '✕ ') + k.text + (k.ok ? '' : ' (' + euro(k.abweichung, 2) + ')'); }).join('\n')) + '">' + (gut ? 'Kontrollen stimmen' : 'Kontrolle prüfen') + '</span></div>' +
      '<p class="hinweis tt" data-an="Gewinn und Verlust je Jahr">Umsatz und Kosten je Vertragsjahr. Gross Profit nach der Umlage der Niederlassung, EBITA nach Hauptverwaltung und Business Unit. Zinsen und Risikozuschlag stehen im Preis, mindern das EBITA aber nicht.</p>' + guvTabelle(js, Z, 'Plan-GuV') +
      '<details class="rw"><summary>Überleitung vom kalkulierten Gewinn zum EBITA</summary>' + guvTabelle(js, G.ueberleitung, 'Überleitung') + '</details></div>';
  }
  function guvPruefung(P, R, add) {
    if (!R || R.gesperrt) return;
    GV.guv(P, R).kontrollen.forEach(function (k) { if (!k.ok) add('rot', 'Plan-GuV: Kontrolle „' + k.text + '“ weicht um ' + euro(k.abweichung, 2) + ' ab', 'summary', 'Regel', {}); });
    var M = R.ueberleitung.margeJahr, rot = R.jahre.filter(function (j) { return M[j].ebita < -0.5; });
    if (rot.length) add('gelb', 'Verlust in ' + rot.join(', ') + ': EBITA ' + (rot.length > 1 ? 'zusammen ' : '') + euro(summe(rot.map(function (j) { return M[j].ebita; }))) + '; Preise, Mengen und Besetzung dieser Jahre prüfen', 'summary', 'Regel', {});
  }
