  // ───── Jahresraster (ENTSCHEIDUNGEN Nr. 41) ─────
  // Umschalter „Liste | Jahre“ in Listen mit Jahreswerten: alle Einträge als Zeilen, alle Jahre als Spalten, direkt bearbeitbar.
  // Zellen sind Jahresfelder („leer = wie Vorjahr“, blass der geltende Wert); Pfeiltasten wechseln die Zelle, Strg+V fügt einen Bereich
  // ein, Strg+R füllt nach rechts, Strg+D übernimmt den Wert der Zelle darüber. Jede Eingabe und jedes Einfügen ist ein Rückgängig-Schritt.
  var RASTER = {
    personal: { liste: 'personal', werte: [['fteNetto', 'FTE netto je Tag', 'zahl', 2], ['fteBrutto', 'Brutto-FTE (Abdeckungsrechnung)', 'zahl', 2]] },
    overhead: { liste: 'overhead', werte: [['fte', 'FTE', 'zahl', 2]] },
    preise: { liste: 'preise', werte: [['mengen', 'Planmenge', 'zahl', 0], ['mindestmengen', 'Mindestmenge (Vertrag)', 'zahl', 0]] }
  };
  ['opex', 'miete', 'fremd', 'sopro'].forEach(function (b) { RASTER[b] = { liste: 'positionen', block: b, werte: [['menge', 'Menge', 'zahl', 2]] }; });
  var RASTER_KEY = 'kalk-raster';
  S.raster = {}; S.rasterWert = {};
  try { var rs = JSON.parse(localStorage.getItem(RASTER_KEY) || '{}'); if (rs && typeof rs === 'object') S.raster = rs; } catch (e) { /* */ }
  function rasterAn(view) { return !!(RASTER[view] && S.raster[view] && jahre().length); }
  // Umschalter für die Aktionen im Kopf der Ansicht
  function rasterSchalter(view) {
    if (!RASTER[view] || !jahre().length) return '';
    var an = rasterAn(view);
    return '<div class="umsch" role="group" aria-label="Darstellung"><button type="button" data-act="raster" data-view="' + view + '" data-an="0" aria-pressed="' + !an + '"' + (an ? '' : ' class="on"') + '>Liste</button>' +
      '<button type="button" data-act="raster" data-view="' + view + '" data-an="1" aria-pressed="' + an + '"' + (an ? ' class="on"' : '') + ' title="Alle Einträge × alle Jahre in einem Raster">Jahre</button></div>';
  }
  AKTIONEN.raster = function (t) {
    var v = t.getAttribute('data-view'); S.raster[v] = t.getAttribute('data-an') === '1';
    try { localStorage.setItem(RASTER_KEY, JSON.stringify(S.raster)); } catch (e) { /* */ }
    zeichne();
  };
  // Name im Raster: zurück zur Liste mit geöffnetem Detail
  AKTIONEN['raster-detail'] = function (t) {
    var v = t.getAttribute('data-view'); S.raster[v] = false; S.sel[v] = t.getAttribute('data-id');
    try { localStorage.setItem(RASTER_KEY, JSON.stringify(S.raster)); } catch (e) { /* */ }
    zeichne();
  };
  document.addEventListener('change', function (e) { var el = e.target; if (el.id === 'raster-wert') { S.rasterWert[el.getAttribute('data-view')] = el.value; zeichne(); } });

  function rasterKarte(view) {
    var C = RASTER[view], js = jahre(), R = ok() ? S.R : null, P = S.P;
    var w = C.werte.filter(function (x) { return x[0] === S.rasterWert[view]; })[0] || C.werte[0];
    var zeilen = (P[C.liste] || []).map(function (x, i) { return { x: x, i: i }; }).filter(function (o) { return !C.block || o.x.block === C.block; });
    var h = '<div class="card jraster"><div class="card-kopf"><h3>' + esc(w[1]) + ' je Jahr</h3><div class="aktionen">' +
      (C.werte.length > 1 ? '<label class="sr-only" for="raster-wert">Wert im Raster</label><select id="raster-wert" data-view="' + view + '">' + C.werte.map(function (x) { return '<option value="' + x[0] + '"' + (x === w ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select>' : '') + '</div></div>';
    h += '<div class="tw"><table class="tb jraster"><thead><tr><th>' + esc(REG_BY[view].titel.replace(/ &.*/, '')) + '</th>' +
      js.map(function (j) { return '<th class="z">' + j + (R && R.monate[j] < 12 ? '<span class="sub">' + zahl(R.monate[j], 1) + ' Mon.</span>' : '') + '</th>'; }).join('') + '</tr></thead><tbody>';
    var summen = {};
    zeilen.forEach(function (o) {
      var m = o.x[w[0]], mo = typeof m === 'number' ? (function () { var z = {}; z[js[0]] = m; return z; })() : m;
      js.forEach(function (j) { var g = jwVorjahr(mo, j, js, null); if (istZahl(g)) summen[j] = (summen[j] || 0) + g; });
      h += '<tr><td class="name"><button type="button" class="btn-link" data-act="raster-detail" data-view="' + view + '" data-id="' + esc(o.x.id) + '" title="Detail öffnen">' + esc(o.x.name || o.x.id) + '</button>' + rwChip(o.x) + '</td>' +
        js.map(function (j) { return '<td class="z">' + jahrZelle([C.liste, o.i, w[0]], j, w[1] + ' ' + (o.x.name || o.x.id), w[2], { dez: w[3] }) + '</td>'; }).join('') + '</tr>';
    });
    if (!zeilen.length) h += '<tr><td colspan="' + (js.length + 1) + '" class="leer-text">Noch kein Eintrag.</td></tr>';
    h += '</tbody>' + (zeilen.length > 1 ? '<tfoot><tr><td>Summe</td>' + js.map(function (j) { return '<td class="z">' + (summen[j] !== undefined ? zahl(summen[j], w[3]) : '–') + '</td>'; }).join('') + '</tr></tfoot>' : '') + '</table></div>';
    return h + '<p class="hinweis tt">Leer heißt wie Vorjahr (blass der geltende Wert); hervorgehoben sind Jahre mit neuem Wert. Pfeiltasten wechseln die Zelle, Strg+V fügt einen Bereich aus Excel ein (Einträge × Jahre), Strg+R füllt nach rechts, Strg+D übernimmt den Wert darüber. Der Name öffnet das Detail.</p></div>';
  }

  AKTIONEN['vl-alle'] = function (t) {
    var k = t.getAttribute('data-vlp'); S.vlOffen[k] = true; zeichne();
    // Fokus ins erste bisher verborgene Jahr: dort beginnt meist die nächste Änderung
    requestAnimationFrame(function () { setTimeout(function () { var f = $$('#main input[data-vl="' + k + '"]').filter(function (x) { return !x.value; })[0] || $('#main input[data-vl="' + k + '"]'); if (f) f.focus(); }, 0); });
  };
  AKTIONEN['vl-kurz'] = function (t) { delete S.vlOffen[t.getAttribute('data-vlp')]; zeichne(); };
  // Verlaufszeilen (Jahresfelder außerhalb von Tabellen): ←/→ am Anfang bzw. Ende der Eingabe wechseln das Jahr, ↑/↓ springen ins
  // selbe Jahr der Verlaufszeile darüber bzw. darunter. Enter geht wie Tab zum nächsten Feld (03-rahmen.js), also zum Folgejahr.
  function verlaufZiel(el, k) {
    var vl = el.closest('.verlauf'), fs = felderDer(vl), i = fs.indexOf(el);
    if (k === 'ArrowLeft' || k === 'ArrowRight') return fs[i + (k === 'ArrowLeft' ? -1 : 1)] || null;
    var alle = $$('#main .verlauf').filter(function (v) { return v.offsetParent !== null && felderDer(v).length; }), n = alle[alle.indexOf(vl) + (k === 'ArrowUp' ? -1 : 1)];
    if (!n) return null;
    var nf = felderDer(n), jahr = el.getAttribute('data-p').split('.').pop();
    return nf.filter(function (f) { return f.getAttribute('data-p').split('.').pop() === jahr; })[0] || nf[Math.min(i, nf.length - 1)] || null;
  }
  document.addEventListener('keydown', function (e) {
    var el = e.target;
    if (!istZahlFeld(el) || !el.closest('.verlauf') || el.closest('table') || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    var k = e.key; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(k) < 0) return;
    var v = el.value, a = el.selectionStart, b = el.selectionEnd, alles = a === 0 && b === v.length;
    if (k === 'ArrowLeft' && !(alles || (a === 0 && b === 0))) return;
    if (k === 'ArrowRight' && !(alles || (a === v.length && b === v.length))) return;
    var z = verlaufZiel(el, k); if (!z) return;
    e.preventDefault();
    var p = z.getAttribute('data-p');
    el.blur();
    var ziel = document.contains(z) ? z : $('#main [data-p="' + p + '"]');
    if (ziel) { ziel.focus(); ziel.select(); }
  });
  // Pfeiltasten im Raster: hoch/runter immer, links/rechts am Anfang bzw. Ende der Eingabe
  function rasterZiel(el, k) {
    var td = el.closest('td'), tr = el.closest('tr'), sp = Array.prototype.indexOf.call(tr.children, td);
    if (k === 'ArrowUp' || k === 'ArrowDown') {
      var n = k === 'ArrowUp' ? tr.previousElementSibling : tr.nextElementSibling, z = n && n.children[sp];
      return z ? z.querySelector('input') : null;
    }
    var fs = felderDer(tr), i = fs.indexOf(el);
    return fs[i + (k === 'ArrowLeft' ? -1 : 1)] || null;
  }
  document.addEventListener('keydown', function (e) {
    var el = e.target;
    if (!istZahlFeld(el) || !el.closest('table.jraster') || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    var k = e.key; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(k) < 0) return;
    var v = el.value, a = el.selectionStart, b = el.selectionEnd, alles = a === 0 && b === v.length;
    if (k === 'ArrowLeft' && !(alles || (a === 0 && b === 0))) return;
    if (k === 'ArrowRight' && !(alles || (a === v.length && b === v.length))) return;
    var z = rasterZiel(el, k); if (!z) return;
    e.preventDefault();
    var p = z.getAttribute('data-p');
    el.blur();
    var ziel = document.contains(z) ? z : $('#main [data-p="' + p + '"]');
    if (ziel) { ziel.focus(); ziel.select(); }
  });
