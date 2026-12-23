  /* Lohnkostenmonitor (Nr. 74; src/plan-guv.js): Kette vom Tariflohn bis zum Verkaufssatz, alle Funktionen nebeneinander oder eine Funktion über
   * die Jahre. Alle Werte sind Summen des Kerns, geteilt durch Stunden, FTE und Monate. */
  var LM_EINHEIT = [['stunde', '€/h'], ['monat', '€/Monat'], ['jahr', '€/Jahr'], ['anteil', '%']];
  function lmWahl(name, label, werte, an) {
    return '<div class="feld"><label for="lm-' + name + '">' + label + '</label><select id="lm-' + name + '" data-lm="' + name + '">' + werte.map(function (w) { return '<option value="' + esc(w[0]) + '"' + (String(w[0]) === String(an) ? ' selected' : '') + '>' + esc(w[1]) + '</option>'; }).join('') + '</select></div>';
  }
  function lmStand(R) {
    var s = S.lm = S.lm || { fn: 'alle', jahr: 'lz', einheit: 'stunde' };
    if (s.fn !== 'alle' && !R.personal.some(function (x) { return x.id === s.fn; })) s.fn = 'alle';
    if (s.jahr !== 'lz' && R.jahre.indexOf(+s.jahr) < 0) s.jahr = 'lz';
    return s;
  }
  function lmSpalten(P, R, s) {
    var jahr = function (j) { return j === 'lz' ? 'lz' : +j; };
    if (s.fn === 'alle') return R.personal.map(function (x) { return { titel: x.name || x.id, L: GV.lohnkosten(P, R, x.id), jahr: jahr(s.jahr) }; });
    var L = GV.lohnkosten(P, R, s.fn);
    return R.jahre.map(function (j) { return { titel: String(j), L: L, jahr: j }; }).concat([{ titel: 'Laufzeit', L: L, jahr: 'lz' }]);
  }
  function lmZahl(v, einheit) { return einheit === 'anteil' ? pct(v) : zahl(v, einheit === 'stunde' ? 2 : 0); }
  function lmTabelle(sp, s) {
    var d = sp.map(function (c) { return GV.lohnSicht(c.L, { jahr: c.jahr, einheit: s.einheit }); }), reihen = [];
    d.forEach(function (x) { x.zeilen.forEach(function (z) { if (!reihen.some(function (r) { return r.id === z.id; })) reihen.push(z); }); });
    var ord = GV.LOHN.map(function (z) { return z[0]; }); reihen.sort(function (a, b) { return ord.indexOf(a.id) - ord.indexOf(b.id); });
    return '<div class="tw"><table class="tb" id="lm-tabelle"><thead><tr><th>' + esc(LM_EINHEIT.filter(function (e) { return e[0] === s.einheit; })[0][1]) + '</th>' + sp.map(function (c) { return '<th class="z">' + esc(c.titel) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      reihen.map(function (r) {
        return '<tr' + (r.summe ? ' class="sum"' : '') + ' data-lmz="' + r.id + '"><td class="name">' + esc(r.text) + '</td>' + d.map(function (x) {
          var z = x.zeilen.filter(function (y) { return y.id === r.id; })[0];
          return '<td class="z"' + (z ? ' title="' + esc(pct(z.anteil) + ' vom Verkaufssatz · ' + euro(z.euro)) + '"' : '') + '>' + (z ? lmZahl(z.wert, s.einheit) : '–') + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody><tfoot><tr><td>Einsatzstunden</td>' + d.map(function (x) { return '<td class="z">' + zahl(x.stunden, 0) + '</td>'; }).join('') + '</tr><tr><td>Brutto-FTE</td>' + d.map(function (x) { return '<td class="z">' + (x.fte ? zahl(x.fte, 2) : '–') + '</td>'; }).join('') + '</tr></tfoot></table></div>';
  }
  ANSICHTEN.lohnkosten = function () {
    var P = S.P, R = ok() ? S.R : null, h = ansichtKopf(REG_BY.lohnkosten, 'Vom Tariflohn über Zuschläge, Abwesenheit, Nebenkosten und Umlagen bis zum Verkaufssatz.');
    if (!R) return h + '<div class="card"><p class="leer-text">Rechnung gesperrt, siehe Prüfungen.</p></div>';
    if (!R.personal.length) return h + '<div class="card"><p class="leer-text">Noch keine Funktion im direkten Personal.</p></div>';
    var s = lmStand(R);
    return h + '<div class="card"><h3>Lohnkosten je Funktion</h3><div class="felder eng">' + lmWahl('fn', 'Funktion', [['alle', 'alle nebeneinander']].concat(R.personal.map(function (x) { return [x.id, x.name || x.id]; })), s.fn) +
      (s.fn === 'alle' ? lmWahl('jahr', 'Zeitraum', [['lz', 'Mittel der Laufzeit']].concat(R.jahre.map(function (j) { return [j, String(j)]; })), s.jahr) : '') + lmWahl('einheit', 'Einheit', LM_EINHEIT, s.einheit) + '</div>' +
      '<p class="hinweis tt" data-an="Lohnkosten je Funktion">€/h je Einsatzstunde, €/Monat und €/Jahr je Brutto-FTE (Fremdpersonal: ganze Funktion), % vom Verkaufssatz. Bezahlte Abwesenheit: Urlaub, Feiertage und Krankheit, umgelegt auf die Einsatzstunden. Die Pause zählt mit, wenn sie bezahlt ist.</p>' +
      '<div style="margin-top:10px">' + lmTabelle(lmSpalten(P, R, s), s) + '</div></div>';
  };
  document.addEventListener('change', function (e) { var k = e.target.getAttribute && e.target.getAttribute('data-lm'); if (!k) return; S.lm[k] = e.target.value; zeichne(); });
