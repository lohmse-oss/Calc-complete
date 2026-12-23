  /* Zeilenknöpfe ↑ ↓ ⧉ ✕ in den Tabellen mit wählbaren Zeilen (Personal, Overhead, Sachkosten, Preisbausteine): gleiche Zeichen,
     Reihenfolge und Kürzel wie im Prozesszeitentool und im Leitstand (ENTSCHEIDUNGEN Nr. 66).
     Tasten auf einer Zeile: Alt+↑/↓ verschiebt, Strg+D dupliziert, Entf entfernt. In Feldern gelten die Tasten des Felds. */
  var ZEILEN = {
    personal: { liste: 'personal', wort: 'Funktion', weg: 'pers-weg', neu: 'p' }, overhead: { liste: 'overhead', wort: 'Funktion', weg: 'oh-weg', neu: 'oh' },
    capex: { liste: 'capex', wort: 'Investition', weg: 'cx-weg', neu: 'cx' }, preise: { liste: 'preise', wort: 'Preisbaustein', weg: 'pb-weg', neu: 'pb' },
    opex: { liste: 'positionen', wort: 'Position', weg: 'pos-weg', neu: 'op', block: 'opex' }, miete: { liste: 'positionen', wort: 'Position', weg: 'pos-weg', neu: 'mi', block: 'miete' },
    fremd: { liste: 'positionen', wort: 'Position', weg: 'pos-weg', neu: 'fr', block: 'fremd' }, sopro: { liste: 'positionen', wort: 'Position', weg: 'pos-weg', neu: 'sp', block: 'sopro' }
  };
  var ZK_KOPF = '<th class="zk"><span class="sr-only">Aktionen</span></th>';
  // Zeile einer Ansicht: Regel z, Platz i in ihrer Liste, Plätze p der sichtbaren Zeilen (Monatspositionen liegen über alle Blöcke in einer Liste), Rang n darin
  function zeilenOrt(view, id) {
    var z = ZEILEN[view], l = z ? S.P[z.liste] || [] : [], p = [], i = -1;
    l.forEach(function (x, k) { if (!z.block || x.block === z.block) p.push(k); if (String(x.id) === String(id)) i = k; });
    return { z: z, i: i, p: p, n: p.indexOf(i), x: l[i] };
  }
  function zeilenKnoepfe(view, id) {
    var o = zeilenOrt(view, id); if (!o.x) return '';
    var name = o.z.wort + ' ' + (o.x.name || o.x.id);
    function k(zeichen, wort, act, aus) {
      return '<button type="button" class="ib' + (act === 'z-weg' ? ' weg' : '') + '" data-act="' + act + '" data-view="' + view + '" data-id="' + esc(id) + '"' + (aus ? ' disabled' : '') + ' title="' + wort + '" aria-label="' + esc(wort.split(' (')[0] + ': ' + name) + '">' + zeichen + '</button>';
    }
    return '<td class="zk">' + k('↑', 'Nach oben (Alt+↑)', 'z-hoch', o.n <= 0) + k('↓', 'Nach unten (Alt+↓)', 'z-runter', o.n >= o.p.length - 1) + k('⧉', 'Duplizieren (Strg+D)', 'z-kopie') + k('✕', 'Entfernen (Entf)', 'z-weg') + '</td>';
  }
  // Fokus nach dem Neuzeichnen (bestellt über S.fokusZeile): der benutzte Knopf, am Rand der andere Pfeil, sonst die Zeile
  function zeilenFokus(view, id, act) { S.fokusZeile = [view, id, act]; }
  function zeilenFokusSetzen(view, id, act) {
    var tr = $$('#main tr.wahl[data-id]').filter(function (r) { return r.getAttribute('data-id') === String(id) && r.getAttribute('data-view') === view; })[0]; if (!tr) return;
    var b = act ? $('[data-act="' + act + '"]', tr) : null;
    if (b && b.disabled) b = $('[data-act="' + (act === 'z-hoch' ? 'z-runter' : 'z-hoch') + '"]', tr);
    (b || tr).focus({ preventScroll: true }); (b || tr).scrollIntoView({ block: 'nearest' });
  }
  function zeileSchieben(view, id, r, act) {
    var o = zeilenOrt(view, id), j = o.p[o.n + r];
    if (o.n < 0 || j === undefined) { melde(r < 0 ? 'Steht schon oben.' : 'Steht schon unten.'); return; }
    aendere(function (P) { var l = P[o.z.liste], x = l[o.i]; l[o.i] = l[j]; l[j] = x; }, o.z.wort + ' ' + (o.x.name || id) + ' verschoben');
    zeilenFokus(view, id, act);
  }
  function kopieName(name, vergeben) {
    var n = 1, neu = name + ' (Kopie)';
    while (vergeben.indexOf(neu) >= 0) { n++; neu = name + ' (Kopie ' + n + ')'; }
    return neu;
  }
  // Kopie ohne Verknüpfung zu den Planungswerkzeugen: Eine Übernahme gleicht weiter nur das Original ab
  var KOPIE_OHNE = ['pzt', 'funktionPzt', 'quelleFte', 'lp', 'lpStandort', 'ls', 'abgleich', 'uebersteuert', 'zeitarten'];
  function zeilenKopie(z, x) {
    var vonPzt = z.liste === 'personal' && K.bedarfVon(x) === 'pzt', k = {};
    Object.keys(x).forEach(function (f) {
      if (KOPIE_OHNE.indexOf(f) >= 0 || (vonPzt && f === 'arbeitszeit') || (x.gruppe && f === 'aktiv')) return;   // in einer Alternativgruppe bleibt das Original aktiv
      k[f] = JSON.parse(JSON.stringify(x[f]));
    });
    if (vonPzt) k.bedarf = 'brutto';
    k.id = neueId(z.neu, z.liste === 'preise' ? ['preise'] : undefined);
    k.name = kopieName(x.name || x.id, S.P[z.liste].map(function (y) { return y.name; }));
    return k;
  }
  function zeileKopieren(view, id) {
    var o = zeilenOrt(view, id); if (!o.x) return;
    var z = o.z, name = o.x.name || o.x.id, k = zeilenKopie(z, o.x), v = z.liste === 'preise' ? null : (S.P.verteilung || {})[o.x.id];
    S.sel[view] = k.id; S.fokusNach = z.liste + '.' + (o.i + 1) + '.name';
    aendere(function (P) { P[z.liste].splice(o.i + 1, 0, k); if (v) P.verteilung[k.id] = JSON.parse(JSON.stringify(v)); }, z.wort + ' ' + name + ' dupliziert');
    melde('„' + name + '“ dupliziert' + (z.liste === 'preise' ? '; die Kopie trägt noch keine Kosten (' + REG_BY.verteilung.titel + ')' : v ? ', mit seiner Verteilung' : ''));
  }
  // derselbe Weg wie „Löschen“ im Detail; danach steht der Fokus auf der Nachbarzeile
  function zeileWeg(view, id) {
    var o = zeilenOrt(view, id), j = o.p[o.n + 1] === undefined ? o.p[o.n - 1] : o.p[o.n + 1], nachbar = j === undefined ? null : S.P[o.z.liste][j].id;
    if (!o.x) return;
    AKTIONEN[o.z.weg]({ getAttribute: function () { return String(o.i); } });
    if (nachbar !== null && !$('#dlg').open) zeilenFokus(view, nachbar);
  }
  function ausKnopf(fn) { return function (t) { fn(t.getAttribute('data-view'), t.getAttribute('data-id')); }; }
  AKTIONEN['z-hoch'] = ausKnopf(function (v, id) { zeileSchieben(v, id, -1, 'z-hoch'); });
  AKTIONEN['z-runter'] = ausKnopf(function (v, id) { zeileSchieben(v, id, 1, 'z-runter'); });
  AKTIONEN['z-kopie'] = ausKnopf(zeileKopieren);
  AKTIONEN['z-weg'] = ausKnopf(zeileWeg);
  // Aktion zur Taste, sonst null
  function zeilenTaste(e) {
    var strg = e.ctrlKey || e.metaKey, act = e.target.getAttribute('data-act');
    if (e.shiftKey) return null;
    if (e.altKey && !strg && e.key === 'ArrowUp') return function (v, id) { zeileSchieben(v, id, -1, act); };
    if (e.altKey && !strg && e.key === 'ArrowDown') return function (v, id) { zeileSchieben(v, id, 1, act); };
    if (strg && !e.altKey && e.key.toLowerCase() === 'd') return zeileKopieren;
    return e.key === 'Delete' && !strg && !e.altKey ? zeileWeg : null;
  }
  document.addEventListener('keydown', function (e) {
    var tr = e.target.closest ? e.target.closest('tr.wahl[data-id]') : null, v = tr ? tr.getAttribute('data-view') : null;
    if (!ZEILEN[v] || $('#dlg').open || !(e.target === tr || e.target.closest('td.zk'))) return;
    var fn = zeilenTaste(e); if (!fn) return;
    e.preventDefault(); e.stopPropagation();
    fn(v, tr.getAttribute('data-id'));
  }, true);
