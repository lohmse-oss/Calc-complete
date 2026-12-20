  /* UX-Schnellgewinne aus der Prüfung der Mistral-Vorschläge (docs/PRUEFUNG-MISTRAL.md):
   * Z2 vorige/nächste Position im Detail, X3 Sprung per Schrittnummer und zum nächsten Befund, Y3 geänderte Eingaben gegen den
   * gespeicherten Stand markieren. E2 (Entwurf verzögert sichern) steht in 01-grundlagen.js. */

  // ───── Nach jedem Zeichnen ─────
  function schnellNachZeichnen(main) {
    if (!S.P) return;
    geaendertMarkieren(main);
    detailBlaettern(main);
  }

  // ───── Y3: geänderte Eingaben seit dem Speichern ─────
  // Vergleich mit dem Stand der zuletzt geöffneten oder gespeicherten Datei. Listeneinträge mit Kennung werden über die Kennung
  // verglichen, nicht über die Stelle: Nach dem Löschen einer Zeile gelten die folgenden nicht als geändert.
  var gespCache = { s: null, p: null };
  function gespeichertAkte() {
    if (!S.gespeichertP) return null;
    if (gespCache.s !== S.gespeichertP) { try { gespCache = { s: S.gespeichertP, p: JSON.parse(S.gespeichertP) }; } catch (e) { gespCache = { s: S.gespeichertP, p: null }; } }
    return gespCache.p;
  }
  // { wert } im gespeicherten Stand; neu: der Listeneintrag fehlte dort
  function vorherAn(p) {
    var t = pfad(p), a = S.P, b = gespeichertAkte();
    for (var i = 0; i < t.length; i++) {
      var k = t[i];
      if (b === null || b === undefined) return { wert: undefined };
      if (Array.isArray(a) && Array.isArray(b) && /^\d+$/.test(k) && a[+k] && typeof a[+k] === 'object' && a[+k].id !== undefined) {
        var id = a[+k].id; a = a[+k]; b = b.filter(function (x) { return x && x.id === id; })[0];
        if (!b) return { wert: undefined, neu: true };
        continue;
      }
      a = a === null || a === undefined ? undefined : a[k]; b = b[k];
    }
    return { wert: b };
  }
  function gleichWert(x, y) { return JSON.stringify(x === null ? undefined : x) === JSON.stringify(y === null ? undefined : y); }
  function vorherText(el, v) {
    if (v === undefined || v === null || v === '') return 'leer';
    var t = el.getAttribute('data-t');
    if (t === 'bool') return v ? 'ja' : 'nein';
    if (el.tagName === 'SELECT') { var o = [].slice.call(el.options).filter(function (x) { return x.value === String(v); })[0]; if (o) return o.textContent; }
    var d = el.getAttribute('data-dez');
    return zeigWert(v, t, d !== null ? { dez: +d } : {}) + (t === 'pct' ? ' %' : t === 'euro' ? ' €' : '');
  }
  function geaendertMarkieren(main) {
    if (!gespeichertAkte()) return;
    $$('[data-p]', main).forEach(function (el) {
      if (!/INPUT|SELECT|TEXTAREA/.test(el.tagName)) return;
      var p = el.getAttribute('data-p'), jetzt = hole(S.P, p), v = vorherAn(p);
      if (gleichWert(jetzt, v.wert)) return;
      el.classList.add('geaendert');
      var txt = v.neu ? 'Neu seit dem Speichern' : 'Seit dem Speichern geändert, vorher: ' + vorherText(el, v.wert);
      var alt = titelVon(el);
      el.title = alt ? alt + '\n' + txt : txt;
    });
  }

  // ───── Z2: vorige/nächste Position im Detail ─────
  // Gilt für jede Ansicht mit wählbaren Zeilen (tr.wahl) und Detailkarte. Alt+↑/Alt+↓ oder die Knöpfe ‹ › im Kopf der Karte.
  // Steht der Fokus in einem Feld des Details, steht er danach im selben Feld der nächsten Position.
  function detailZeilen() {
    return $$('#main tr.wahl[data-act="sel"][data-id]').filter(function (tr) { return (tr.getAttribute('data-view') || S.view) === S.view; });
  }
  function detailBlaettern(main) {
    var karte = main.querySelector('.card.detail'), akt = karte && karte.querySelector('.card-kopf .aktionen');
    if (!akt || akt.querySelector('.det-nb')) return;
    var zs = detailZeilen(), ids = zs.map(function (z) { return z.getAttribute('data-id'); }), i = ids.indexOf(String(S.sel[S.view]));
    if (i < 0 || zs.length < 2) return;
    var knopf = function (r, z, txt) { return '<button type="button" class="ib det-nb" data-act="det-nb" data-r="' + r + '"' + (z ? '' : ' disabled') + ' aria-label="' + txt + '" title="' + txt + '">' + (r < 0 ? '‹' : '›') + '</button>'; };
    akt.insertAdjacentHTML('afterbegin', '<span class="det-pos" aria-hidden="true">' + (i + 1) + ' / ' + zs.length + '</span>' +
      knopf(-1, i > 0, 'Vorige Position (Alt+↑)') + knopf(1, i < zs.length - 1, 'Nächste Position (Alt+↓)'));
    if (S.detailFokus !== undefined && S.detailFokus !== null) {
      var k = S.detailFokus; S.detailFokus = null;
      var ziel = k === 'knopf' ? null : detailFelder(karte)[k];
      if (!ziel) ziel = akt.querySelector('.det-nb[data-r="' + (S.detailRichtung || 1) + '"]:not([disabled])') || akt.querySelector('.det-nb:not([disabled])');
      if (ziel) { ziel.focus({ preventScroll: true }); if (ziel.select && ziel.type === 'text') ziel.select(); }
    }
  }
  function detailFelder(karte) { return $$('input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled])', karte); }
  function detailSchritt(r) {
    var zs = detailZeilen(), ids = zs.map(function (z) { return z.getAttribute('data-id'); }), i = ids.indexOf(String(S.sel[S.view]));
    if (i < 0 || !ids[i + r]) return false;
    var ae = document.activeElement, karte = $('#main .card.detail'), k = 'knopf';
    if (ae && karte && karte.contains(ae) && !ae.classList.contains('det-nb')) { var fi = detailFelder(karte).indexOf(ae); if (fi >= 0) k = fi; }
    if (ae && ae.blur && ae !== document.body) ae.blur();   // eine getippte Eingabe zuerst übernehmen (change)
    S.sel[S.view] = ids[i + r]; S.detailFokus = k; S.detailRichtung = r;
    zeichne();
    return true;
  }
  AKTIONEN['det-nb'] = function (t) { detailSchritt(+t.getAttribute('data-r')); };

  // ───── X3: nächster Befund ─────
  // F8 springt zum nächsten roten oder gelben Prüfpunkt (rot zuerst, dann in der Reihenfolge der Schritte), Umschalt+F8 zurück.
  function befunde() {
    var rang = function (c) { var i = REG.indexOf(REG_BY[c.reg]); return (c.ampel === 'rot' ? 0 : 1) * 1000 + (i < 0 ? 999 : i); };
    return (S.pruef || []).filter(function (c) { return (c.ampel === 'rot' || c.ampel === 'gelb') && REG_BY[c.reg] && REG_BY[c.reg].n && c.reg !== 'pruefung'; })
      .map(function (c, i) { return { c: c, k: rang(c) * 1000 + i }; }).sort(function (x, y) { return x.k - y.k; }).map(function (o) { return o.c; });
  }
  function naechsterBefund(r) {
    var bs = befunde();
    if (!bs.length) { melde('Keine offenen Befunde: alle Prüfungen in Ordnung'); return; }
    var i = typeof S.befundI === 'number' ? S.befundI + r : (r > 0 ? 0 : bs.length - 1);
    i = (i % bs.length + bs.length) % bs.length; S.befundI = i;
    var c = bs[i];
    S.fokusNach = c.feld || null;
    geheZu(c.reg, c.sel);
    melde('Befund ' + (i + 1) + ' von ' + bs.length + (c.ampel === 'rot' ? ' (Fehler)' : ' (zu prüfen)') + ': ' + kuerze(c.text, 110));
  }
  document.addEventListener('keydown', function (e) {
    if (!S.P || $('#dlg').open) return;
    if (e.key === 'F8' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); naechsterBefund(e.shiftKey ? -1 : 1); return; }
    if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && e.target.tagName !== 'SELECT' && $('#main .card.detail')) {
      if (detailSchritt(e.key === 'ArrowUp' ? -1 : 1)) e.preventDefault();
    }
  });
