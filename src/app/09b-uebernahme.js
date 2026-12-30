  /* Übernahme & Abgleich: Übergaben aus dem Prozesszeitentool und dem Lagerplaner laden (src/uebernahme.js), jede Änderung vor dem
   * Übernehmen im Dialog zeigen, Herkunft und Übersteuerungen an den Einträgen. Regeln des Abgleichs: KONZEPT-RECHENKERN.md Abschnitt 7. */
  var UE = window.PZKALKUE;
  var QUELLEN = {
    leitstand: { titel: 'Leitstand', dem: 'dem Leitstand', liefert: 'Vorgaben des Angebots: Preisbausteine mit Einheit und Mengen je Jahr.', pflegt: 'Name, Abrechnungsart, Einheit, Preise, Status und Option der Preisbausteine' },
    prozesszeitentool: { titel: 'Prozesszeitentool', dem: 'dem Prozesszeitentool', liefert: 'Funktionen mit Brutto- und Netto-FTE, Abdeckungsstunden und Schichtzuschlag je Jahr, Geräte mit Anzahl je Jahr, dazu ein Vorschlag für die Verteilung auf die Preisbausteine.', pflegt: 'Lohngruppe, Zulage, Herkunft, Stundensatz des Dienstleisters, Name; bei Geräten Preis, Beschaffung und Abschreibung' },
    lagerplaner: { titel: 'Lagerplaner', dem: 'dem Lagerplaner', liefert: 'Halle mit Fläche und Miete je m², Stückliste mit Menge und Stückpreis (mit Montage, Rückbau und Zuschlägen), Flurförderzeuge mit Anzahl und Beschaffung.', pflegt: 'Name, Kategorie, Abschreibung, Restwert, Zinsen, Inflation, Vorlauf, Leasingrate und Kaufpreis der Flurförderzeuge' }
  };
  var FELD_TEXT = { mengen: 'Mengen je Jahr', einheit: 'Einheit', kundenAT: 'Arbeitstage Kunde', fteBrutto: 'Brutto-FTE', fteNetto: 'FTE netto', stunden: 'Einsatzstunden', schichtzuschlag: 'Schichtzuschlag', schichtzuschlagSteuerfrei: 'steuerfreier Schichtzuschlag', menge: 'Menge', preis: 'Stückpreis', preisMonat: 'Preis je Monat',
    name: 'Bezeichnung', block: 'Kostenblock', art: 'Art', kategorie: 'Kategorie', vonJahr: 'Abschreibung ab', bisJahr: 'Abschreibung bis', zinsen: 'Zinsen', bereiche: 'Bereiche', lg: 'Lohngruppe', land: 'Land' };
  var LISTE_TEXT = { personal: 'Personal', capex: 'Investition', positionen: 'Position', preise: 'Preisbaustein', overhead: 'Indirekte Personalkosten' };

  function quelleVon(x) { return x.ls ? 'leitstand' : x.lp ? 'lagerplaner' : (x.pzt ? 'prozesszeitentool' : null); }
  function regVonEintrag(liste, x) { return liste === 'positionen' ? x.block : liste; }
  // Pfad eines übersteuerten Eintrags: Listen über den Index, der Kalender ist ein Objekt
  function ueberPfad(u) {
    if (u.liste === 'kalender') return { x: S.P.kalender, pfad: ['kalender'], i: -1, reg: 'kalender' };
    var i = (S.P[u.liste] || []).findIndex(function (y) { return y.id === u.id; }), x = (S.P[u.liste] || [])[i];
    return { x: x, pfad: [u.liste, i], i: i, reg: x ? regVonEintrag(u.liste, x) : 'uebernahme' };
  }
  function verknuepft() {
    var out = [];
    ['preise', 'personal', 'capex', 'positionen'].forEach(function (l) { (S.P[l] || []).forEach(function (x, i) { var q = quelleVon(x); if (q) out.push({ liste: l, i: i, x: x, quelle: q }); }); });
    return out;
  }
  function uebersteuertVon(id) { return (S.ueber || []).filter(function (u) { return u.id === id; }); }
  // Wert eines führenden Felds kurz: Zahl, Betrag oder Verlauf je Jahr
  function feldWert(f, v) {
    if (v === undefined || v === null) return '–';
    if (f === 'schichtzuschlag' || f === 'schichtzuschlagSteuerfrei') return typeof v === 'object' ? verlaufKurz(v, 'pct') : pct(v, 1);
    if (typeof v === 'object' && !Array.isArray(v)) return verlaufKurz(v, 'zahl');
    if (f === 'preis' || f === 'preisMonat') return euro(v, 2);
    if (typeof v === 'number') return zeigWert(v, 'zahl');
    if (typeof v === 'boolean') return v ? 'ja' : 'nein';
    return String(v);
  }
  function datumZeit(iso) { if (!iso) return '–'; var d = new Date(iso); return isNaN(d) ? String(iso) : d.toLocaleDateString('de-DE') + ' ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); }
  function ueStand() {
    var Q = S.P.quellen || {}, t = Object.keys(QUELLEN).filter(function (q) { return Q[q]; }).map(function (q) { return QUELLEN[q].titel; });
    var n = (S.ueber || []).length;
    return (t.length ? t.join(' und ') : 'noch keine Übergabe') + (n ? ' · ' + n + ' übersteuert' : '');
  }

  // Herkunft am Eintrag (Listen und Detail): Werkzeug oder manuell, dazu „übersteuert“
  function herkunftChip(x) {
    var n = uebersteuertVon(x.id).length, h;
    if (x.ls) h = '<span class="chip ls" title="Mengen aus den Vorgaben des Leitstands">Leitstand</span>';
    else if (x.lp) h = '<span class="chip lp" title="aus dem Lagerplaner übernommen">Lagerplaner</span>';
    else if (x.pzt || x.quelleFte === 'prozesszeitentool' || (x.fteBrutto !== undefined && x.fteBrutto !== null)) h = '<span class="chip pzt" title="aus dem Prozesszeitentool übernommen">PZT</span>';
    else if (x.richtwert) h = rwChip(x).trim();
    else h = '<span class="chip hand">manuell</span>';
    return h + (n ? ' <span class="chip ueber" title="' + n + ' Wert' + (n === 1 ? '' : 'e') + ' weicht vom Werkzeug ab">übersteuert</span>' : '');
  }
  // Herkunft am Namen, nur wenn die Spalte „Herkunft“ aus Platzgründen ausgeblendet ist (unter 860 px Arbeitsbreite)
  function hkEng(x) { return ' <span class="hk-eng">' + herkunftChip(x) + '</span>'; }
  // Abgleich im Detail eines verknüpften Eintrags: führende Felder, geliefert, übersteuert mit Begründung
  function abgleichBox(liste, i, kompakt) {
    var x = S.P[liste][i], q = quelleVon(x), w = x.abgleich && x.abgleich.werte;
    if (!q) return '';
    var ue = uebersteuertVon(x.id), felder = UE.FUEHREND[liste].filter(function (f) { return (w && f in w) || ue.some(function (u) { return u.feld === f; }); });
    var st = (S.P.quellen || {})[q];
    var h = '<div class="abgleich"><h3>' + (kompakt ? esc(x.name || x.id) + ' <span class="sub">Abgleich mit ' + esc(QUELLEN[q].dem) + '</span>' : 'Abgleich mit ' + esc(QUELLEN[q].dem)) + '</h3>';
    if (!w) return h + '<p class="hinweis">Ohne festgehaltene Werte (frühere Übernahme): Die nächste Übernahme setzt die führenden Felder auf die Werte des Werkzeugs.</p></div>';
    h += '<div class="tw"><table class="tb"><thead><tr><th>Feld</th><th class="z">Kalkulation</th><th class="z">Geliefert</th>' + (kompakt ? '' : '<th>Stand</th>') + '<th>Begründung</th><th><span class="sr-only">Aktion</span></th></tr></thead><tbody>' +
      felder.map(function (f) {
        var u = ue.filter(function (y) { return y.feld === f; })[0];
        return '<tr><td>' + esc(FELD_TEXT[f] || f) + '</td><td class="z">' + esc(feldWert(f, x[f])) + '</td><td class="z">' + esc(feldWert(f, w[f])) + '</td>' +
          (kompakt ? '' : '<td>' + (u ? '<span class="chip ueber">übersteuert</span>' : '<span class="chip ok">wie geliefert</span>') + '</td>') +
          '<td>' + (u ? eingabe([liste, i, 'uebersteuert', f], 'text', { klasse: 'zelle' + (u.begruendung ? '' : ' fehl-leer'), label: 'Begründung ' + (FELD_TEXT[f] || f), platzhalter: 'Begründung (Pflicht)' }) : (kompakt ? '<span class="chip ok">wie geliefert</span>' : '')) + '</td>' +
          '<td class="c">' + (u ? '<button type="button" class="btn klein" data-act="ue-zurueck" data-l="' + liste + '" data-i="' + i + '" data-f="' + f + '" title="Wert des Werkzeugs wieder übernehmen">Wert des Werkzeugs</button>' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>' + (kompakt ? '</div>' :
      '<p class="hinweis tt">Führend ist ' + esc(QUELLEN[q].titel) + ' für ' + UE.FUEHREND[liste].map(function (f) { return FELD_TEXT[f]; }).join(', ') + '. Ein abweichender Wert bleibt bei der nächsten Übernahme; liefert das Werkzeug dann etwas anderes, zeigt der Dialog den Konflikt.' +
      (st && st.uebernommen ? ' Übernommen ' + esc(datumZeit(st.uebernommen)) + (st.datei ? ' aus ' + esc(st.datei) : '') + '.' : '') + '</p></div>');
    return h;
  }
  // Schwebender Abgleich (Pilot): Die Herkunftsmarke eines verknüpften Eintrags öffnet den Abgleich an der Zeile, ohne Auswahl
  // und Detail. Enter oder „Fertig“ übernimmt, Esc nimmt alle Änderungen seit dem Öffnen zurück, ein Klick daneben schließt.
  function herkunftKnopf(liste, x) {
    var i = (S.P[liste] || []).indexOf(x);
    if (!quelleVon(x) || i < 0 || !(x.abgleich && x.abgleich.werte)) return herkunftChip(x);
    var k = liste + ':' + x.id, auf = !!(S.uePop && S.uePop.k === k);
    return '<button type="button" class="hk-knopf" data-act="ue-pop" data-k="' + esc(k) + '" data-l="' + liste + '" data-i="' + i + '" aria-haspopup="dialog" aria-expanded="' + auf + '"' + (auf ? ' aria-controls="ue-pop"' : '') +
      ' title="Abgleich mit dem Werkzeug: Werte, Begründung, Wert des Werkzeugs">' + herkunftChip(x) + '</button>';
  }
  function uePopKnopf(main) { return S.uePop ? main.querySelector('[data-act="ue-pop"][data-k="' + CSS.escape(S.uePop.k) + '"]') : null; }
  function uePopLage() {
    var main = $('#main'), b = uePopKnopf(main), p = $('#ue-pop');
    if (!p || !b) return;
    var r = b.getBoundingClientRect(), m = main.getBoundingClientRect();
    if (r.bottom < m.top || r.top > m.bottom) { uePopZu(false); return; }
    var w = p.offsetWidth, hh = p.offsetHeight, l = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)), t = r.bottom + 4;
    if (t + hh > innerHeight - 8 && r.top - hh - 4 >= 8) t = r.top - hh - 4;
    p.style.left = l + 'px'; p.style.top = Math.max(8, t) + 'px';
  }
  // aus zeichneJetzt (03-rahmen.js): schwebenden Abgleich ans Ende der Ansicht setzen und an seine Marke legen
  function uePopNachZeichnen(main) {
    if (!S.uePop) return;
    var o = S.uePop, b = uePopKnopf(main), x = S.P && (S.P[o.l] || [])[o.i];
    if (!b || b.offsetParent === null || !x || o.l + ':' + x.id !== o.k) { S.uePop = null; return; }
    main.insertAdjacentHTML('beforeend', '<div class="ue-pop" id="ue-pop" role="dialog" aria-label="Abgleich ' + esc(x.name || x.id) + '">' + abgleichBox(o.l, o.i, true) +
      '<p class="ue-pop-fuss"><span class="hinweis">Enter übernimmt · Esc nimmt zurück</span><button type="button" class="btn prim klein" data-act="ue-pop-zu">Fertig</button></p></div>');
    begriffeMachen($('#ue-pop'));
    uePopLage();
  }
  // nach dem Fokus der Ansicht: beim Öffnen ins erste Feld, beim Schließen zurück auf die Marke
  function uePopFokus(main, warDrin) {
    var f = S.uePopFokus, p0 = $('#ue-pop'); S.uePopFokus = null;
    if (!f && warDrin && p0 && !p0.contains(document.activeElement)) f = 'innen';   // Feld oder Knopf ist mit dem Neuzeichnen weg: im Abgleich bleiben
    if (!f) return;
    if (f === 'innen') { var p = $('#ue-pop'), e = p && (p.querySelector('input:not([disabled])') || p.querySelector('[data-act="ue-pop-zu"]')); if (e) { e.focus({ preventScroll: true }); if (e.select) e.select(); } }
    else { var b = main.querySelector('[data-act="ue-pop"][data-k="' + CSS.escape(f) + '"]'); if (b) b.focus({ preventScroll: true }); }
  }
  function uePopZu(fokus) {
    if (!S.uePop) return;
    if (fokus) S.uePopFokus = S.uePop.k;
    S.uePop = null; zeichne();
  }
  function uePopVerwerfen() {
    var o = S.uePop, el = document.activeElement;
    if (!o) return;
    if (el && el.tagName === 'INPUT' && el.closest('#ue-pop')) el.value = el.defaultValue;   // getippt, noch nicht übernommen
    var n = S.undo.length - o.undo;
    uePopZu(true);
    if (n > 0) verlaufGehe(-n);
  }
  AKTIONEN['ue-pop'] = function (t) {
    var k = t.getAttribute('data-k');
    if (S.uePop && S.uePop.k === k) { uePopZu(true); return; }
    S.uePop = { k: k, l: t.getAttribute('data-l'), i: +t.getAttribute('data-i'), undo: S.undo.length };
    S.uePopFokus = 'innen'; zeichne();
  };
  AKTIONEN['ue-pop-zu'] = function () { uePopZu(true); };
  document.addEventListener('keydown', function (e) {
    if (!S.uePop) return;
    var el = e.target, drin = el.closest && el.closest('#ue-pop');
    if (e.key === 'Escape' && !$('#dlg').open) { e.preventDefault(); e.stopPropagation(); uePopVerwerfen(); }
    else if (e.key === 'Enter' && drin && el.tagName === 'INPUT' && el.type === 'text') { e.preventDefault(); e.stopPropagation(); el.blur(); uePopZu(true); }
  }, true);
  document.addEventListener('click', function (e) {
    if (!S.uePop || !e.target.closest || !document.contains(e.target)) return;
    if (e.target.closest('#ue-pop, [data-act="ue-pop"], dialog')) return;
    uePopZu(false);
  });
  $('#main').addEventListener('scroll', uePopLage);
  window.addEventListener('resize', uePopLage);
  AKTIONEN['ue-zurueck'] = function (t) {
    var l = t.getAttribute('data-l'), i = +t.getAttribute('data-i'), f = t.getAttribute('data-f');
    aendere(function (P) {
      var x = l === 'kalender' ? P.kalender : P[l][i], w = x.abgleich.werte;
      if (w[f] === undefined) delete x[f]; else x[f] = kopie(w[f]);
      if (x.uebersteuert) { delete x.uebersteuert[f]; if (!Object.keys(x.uebersteuert).length) delete x.uebersteuert; }
    }, (FELD_TEXT[f] || f) + ' wieder vom Werkzeug');
  };
  AKTIONEN['ue-laden'] = function () { if (S.P) $('#file-ue').click(); else uebergabeWaehlen(); };

  // Prüfungen zur Übernahme (aus pruefungen() in 09-pruefung.js)
  // Übernommene Geräte, Regale und Flächen ohne Preis: Das Werkzeug liefert die Menge, den Preis pflegt die Kalkulation
  function preisPruefungen(add) {
    [['capex', 'preis', 'Investition ', 'Stückpreis fehlt'], ['positionen', 'preisMonat', 'Position ', 'Preis je Monat fehlt']].forEach(function (l) {
      (S.P[l[0]] || []).forEach(function (x, i) {
        var q = quelleVon(x); if (!q || x[l[1]] > 0 || (l[0] === 'positionen' && x.preisMonat === 0)) return;   // 0 € heißt beigestellt
        add('gelb', l[2] + (x.name || x.id) + ': ' + l[3] + ' (aus ' + QUELLEN[q].dem + ' ohne Preis)', l[0] === 'capex' ? 'capex' : x.block, 'Abgleich', { feld: l[0] + '.' + i + '.' + l[1], sel: x.id });
      });
    });
  }
  // Stände des Lagerplaners: je Standort einer, sonst der eine
  function lagerStaende() {
    var q = (S.P.quellen || {}).lagerplaner; if (!q) return [];
    var so = q.standorte || {}, ks = Object.keys(so);
    return ks.length ? ks.map(function (k) { return { name: so[k].name || k, st: so[k] }; }) : [{ name: '', st: q }];
  }
  // Hinweis des Lagerplaners, den die Kalkulation schon erledigt hat: Miete eingetragen, Anzahl des Fahrzeugs bekannt
  function lagerHinweisErledigt(t) {
    var L = (S.P.positionen || []).concat(S.P.capex || []), m = /^Anzahl der Flurförderzeuge „(.+?)“ fehlt/.exec(t);
    if (m) return L.some(function (x) { return x.lp && x.name === m[1] && x.menge > 0; });
    if (!/^Miete der Halle ist nicht angegeben/.test(t)) return false;
    var M = L.filter(function (x) { return x.lp && x.block === 'miete'; });
    return M.length > 0 && M.every(function (x) { return x.preisMonat > 0; });
  }
  // Fehlende Angaben des Lagerplaners, solange die Kalkulation sie nicht aus anderer Quelle hat (Liste kurzer Texte)
  function lagerFehlt(st) {
    var f = st.fehlt || {}, L = (S.P.positionen || []).concat(S.P.capex || []);
    var t = (f.ffz || []).filter(function (n) { return !L.some(function (x) { return (x.lp || x.pzt) && x.name === n && x.menge > 0; }); }).map(function (n) { return 'Anzahl ' + n; });
    return (f.investitionen ? ['Investitionen (kein machbares Layout)'] : []).concat(t);
  }
  // Hinweistexte des Lagerplaners zu denselben Lücken: nicht zweimal nennen
  function lagerHinweiseOffen(st) {
    var f = st.fehlt || {};
    return (st.hinweise || []).filter(function (t) { return !lagerHinweisErledigt(t) && !(f.investitionen && /^Ohne machbares Layout entsteht keine Stückliste/.test(t)) && !(f.ffz && /^Anzahl der Flurförderzeuge „.+?“ fehlt/.test(t)); });
  }
  function lagerPruefungen(add) {
    lagerStaende().forEach(function (o) {
      var wo = o.name ? ' ' + o.name : '', m = o.st.machbarkeit, h = lagerHinweiseOffen(o.st), f = lagerFehlt(o.st);
      if (m && m.machbar === false) add('gelb', 'Lagerplanung' + wo + ' nicht machbar, alle Werte vorläufig: ' + UE.machbarkeitText(m), 'uebernahme', 'Abgleich', {});
      if (f.length) add('gelb', 'Im Lagerplaner' + wo + ' fehlt: ' + f.join(', ') + '. Fehlend heißt nicht 0; Angabe ergänzen und neu übernehmen oder hier eintragen', 'uebernahme', 'Abgleich', {});
      if (h.length) add('gelb', 'Hinweise des Lagerplaners' + wo + ': ' + h.join('; '), 'uebernahme', 'Abgleich', {});
    });
  }
  function lagerAnzeige() {
    var L = lagerStaende(), chip = function (kl, text, titel) { return '<span class="chip ' + kl + '"' + (titel ? ' title="' + esc(titel) + '"' : '') + '>' + esc(text) + '</span>'; };
    var m = L.map(function (o) {
      var x = o.st.machbarkeit, wo = o.name && L.length > 1 ? o.name + ': ' : '';
      return !x ? '' : x.machbar ? chip('ok', wo + 'machbar') : chip('gelb', wo + 'nicht machbar', UE.machbarkeitText(x));
    }).filter(Boolean).join(' ');
    var h = []; L.forEach(function (o) { (o.st.hinweise || []).forEach(function (t) { h.push((o.name && L.length > 1 ? o.name + ': ' : '') + t); }); });
    var f = []; L.forEach(function (o) { lagerFehlt(o.st).forEach(function (t) { f.push((o.name && L.length > 1 ? o.name + ': ' : '') + t); }); });
    return anzeige('Machbarkeit', m || '–') + (f.length ? anzeige('Fehlt', chip('gelb', anz(f.length, 'Angabe', 'Angaben'), f.join('; '))) : '') + anzeige('Hinweise', h.length ? chip('gelb', anz(h.length, 'Hinweis', 'Hinweise'), h.join('; ')) : '–');
  }
  // Dieselbe Übersteuerung an mehreren Einträgen (ab drei): eine Prüfung, eine Begründung für alle (Nr. 98)
  function ueSammel(add) {
    var je = {}, einzeln = [];
    (S.ueber || []).forEach(function (u) { if (!u.begruendung) { var k = u.quelle + '|' + u.liste + '|' + u.feld; (je[k] = je[k] || []).push(u); } });
    Object.keys(je).forEach(function (k) {
      var L = je[k], u = L[0]; if (L.length < PZ_GRUPPE) { einzeln = einzeln.concat(L); return; }
      add('gelb', 'Übersteuert ohne Begründung: ' + (FELD_TEXT[u.feld] || u.feld) + ' weicht bei ' + L.length + ' Einträgen von ' + QUELLEN[u.quelle].dem + ' ab: ' + L.slice(0, 3).map(function (x) { return x.name; }).join(', ') + (L.length > 3 ? ' (+' + (L.length - 3) + ' weitere)' : ''),
        'uebernahme', 'Abgleich', { fix: { text: 'Gemeinsam begründen …', frage: function () { ueGemeinsam(L); } } });
    });
    return einzeln;
  }
  function ueGemeinsam(L) {
    var was = FELD_TEXT[L[0].feld] || L[0].feld;
    frage('Gemeinsam begründen', '<p>' + esc(was) + ' bei ' + L.length + ' Einträgen:</p><ul class="dlg-liste">' + L.map(function (u) { return '<li>' + esc(u.name + ': ' + feldWert(u.feld, u.wert) + ' statt ' + feldWert(u.feld, u.geliefert)) + '</li>'; }).join('') +
      '</ul><div class="felder eng"><div class="feld breit"><label for="ue-grund">Begründung</label><input type="text" id="ue-grund" maxlength="200" autocomplete="off"></div></div>', [{ wert: true, text: 'Begründen', prim: true }, { wert: null, text: 'Abbrechen' }]).then(function (w) {
      var t = String(($('#ue-grund') || {}).value || '').trim(); if (!w) return;
      if (!t) { melde('Ohne Begründung nichts geändert'); return; }
      aendere(function (P) { L.forEach(function (u) { var x = u.liste === 'kalender' ? P.kalender : P[u.liste].filter(function (y) { return y.id === u.id; })[0]; (x.uebersteuert = x.uebersteuert || {})[u.feld] = t; }); }, anz(L.length, 'Übersteuerung', 'Übersteuerungen') + ' begründet');
    });
  }
  function ueberPruefungen(add) {
    ueSammel(add).forEach(function (u) {
      add('gelb', 'Übersteuert ohne Begründung: ' + u.name + ', ' + (FELD_TEXT[u.feld] || u.feld) + ' ' + feldWert(u.feld, u.wert) + ' statt ' + feldWert(u.feld, u.geliefert) + ' aus ' + QUELLEN[u.quelle].dem, ueberPfad(u).reg, 'Abgleich');
    });
    preisPruefungen(add);
    lagerPruefungen(add);
    var Q = S.P.quellen || {};
    Object.keys(QUELLEN).forEach(function (q) {
      if (Q[q] && Q[q].uebernommen) add('info', 'Übernahme aus ' + QUELLEN[q].dem + ' vom ' + datumZeit(Q[q].uebernommen) + (Q[q].datei ? ' (' + Q[q].datei + ')' : '') + (Q[q].preisstand ? ', Preisstand ' + Q[q].preisstand : ''), 'uebernahme', 'Abgleich');
    });
    mappePruefungen(add); ausPruefungen(add);
    // Nutzungsszenario des Lagerplaners: Abweichungen von seinen Prämissen sind Annahmen der Lagerplanung, die das Angebot trägt
    var nu = Q.lagerplaner && Q.lagerplaner.nutzung;
    if (nu && nu.abweichungen && nu.abweichungen.length) add('info', 'Lagerplanung „' + (nu.name || nu.id) + '“ weicht von den Prämissen des Szenarios ab: ' + nu.abweichungen.join('; '), 'uebernahme', 'Abgleich');
  }

  // Stand je Werkzeug: Ohne verbundene Projektmappe weiß die Kalkulation nicht, ob es einen neueren gibt (Nr. 99)
  function ueStandChip(q, da) {
    var chip = function (kl, t, titel) { return '<span class="chip ' + kl + '" data-ue-stand="' + q + '"' + (titel ? ' title="' + esc(titel) + '"' : '') + '>' + t + '</span>'; };
    if (!da) return chip('', 'noch nicht übernommen');
    if (!MAPPE) return chip('', 'nicht verbunden', 'Werte sind übernommen. Ob es einen neueren Stand gibt, zeigt erst die verbundene Projektmappe (unten: Ordner wählen).');
    return mappeStaende().some(function (x) { return x.quelle === q && x.stand === 'neu'; }) ? chip('gelb', 'neuer Stand', 'In der Projektmappe liegt ein Stand, der noch nicht übernommen ist.') : chip('ok', 'übernommen');
  }

  // ───── Ansicht ─────
  ANSICHTEN.uebernahme = function () {
    var Q = S.P.quellen || {}, V = verknuepft(), ue = S.ueber || [];
    var h = ansichtKopf(REG_BY.uebernahme, 'Die Planungswerkzeuge liefern Mengen und Ressourcen; jede Übernahme zeigt vorher alle Änderungen.',
      '<button type="button" class="btn prim" data-act="ue-laden">Übergabe laden …</button>');
    h += '<div class="cards">' + Object.keys(QUELLEN).map(function (q) {
      var st = Q[q], n = V.filter(function (v) { return v.quelle === q; }).length, nu = ue.filter(function (u) { return u.quelle === q; }).length;
      return '<div class="card quelle"><div class="card-kopf"><h3>' + esc(QUELLEN[q].titel) + '</h3><div class="aktionen">' + ueStandChip(q, st || n) + '</div></div>' +
        '<p class="hinweis tt">' + esc(QUELLEN[q].liefert) + '</p><div class="felder eng" style="margin-top:10px">' +
        anzeige('Übernommen', st && st.uebernommen ? esc(datumZeit(st.uebernommen)) : '–') + anzeige('Datei', st && st.datei ? esc(st.datei) : '–') +
        (q === 'lagerplaner' ? lagerAnzeige() + ausAnzeige() + anzeige('Erstellt im Lagerplaner', st && st.erstellt ? esc(datumZeit(st.erstellt)) : '–') + anzeige('Preisstand', st && st.preisstand ? esc(st.preisstand) : '–') +
          anzeige('Nutzungsszenario', st && st.nutzung ? esc(st.nutzung.name || st.nutzung.id) + (st.nutzung.abweichungen ? ' <span class="chip gelb" title="' + esc(st.nutzung.abweichungen.join('; ')) + '">' + anz(st.nutzung.abweichungen.length, 'Abweichung', 'Abweichungen') + '</span>' : '') : '–') : '') +
        anzeige('Verknüpfte Einträge', String(n)) + anzeige('Übersteuert', nu ? '<span class="amber">' + nu + '</span>' : '0') + '</div>' +
        '<p class="hinweis tt">Die Kalkulation pflegt: ' + esc(QUELLEN[q].pflegt) + '.</p></div>';
    }).join('') + '</div>';
    h += mappeKarte();

    if (ue.length) {
      h += '<div class="card"><h3>Übersteuerungen</h3><div class="tw"><table class="tb"><thead><tr><th>Eintrag</th><th>Feld</th><th class="z">Kalkulation</th><th class="z">Geliefert</th><th>Begründung</th><th><span class="sr-only">Aktion</span></th></tr></thead><tbody>' +
        ue.map(function (u) {
          var up = ueberPfad(u), i = up.i, reg = up.reg;
          return '<tr><td class="name"><button type="button" class="lnk" data-go="' + esc(reg) + '" data-sel="' + esc(u.id) + '">' + esc(u.name) + '</button><span class="sub">' + esc(QUELLEN[u.quelle].titel) + ' · ' + esc(REG_BY[reg] ? REG_BY[reg].titel : reg) + '</span></td>' +
            '<td>' + esc(FELD_TEXT[u.feld] || u.feld) + '</td><td class="z">' + esc(feldWert(u.feld, u.wert)) + '</td><td class="z">' + esc(feldWert(u.feld, u.geliefert)) + '</td>' +
            '<td>' + eingabe(up.pfad.concat(['uebersteuert', u.feld]), 'text', { klasse: 'zelle' + (u.begruendung ? '' : ' fehl-leer'), label: 'Begründung ' + u.name + ' ' + (FELD_TEXT[u.feld] || u.feld), platzhalter: 'Begründung (Pflicht)' }) + '</td>' +
            '<td class="c"><button type="button" class="btn klein" data-act="ue-zurueck" data-l="' + u.liste + '" data-i="' + i + '" data-f="' + u.feld + '">Wert des Werkzeugs</button></td></tr>';
        }).join('') + '</tbody></table></div><p class="hinweis tt">Ein übersteuerter Wert bleibt bei jeder neuen Übernahme. Ohne Begründung steht er in den Prüfungen unter „Zu prüfen“.</p></div>';
    }

    h += '<div class="card"><h3>Verknüpfte Einträge</h3>';
    if (!V.length) h += '<p class="leer-text">Noch nichts übernommen. „Übergabe laden …“ liest die Datei des Prozesszeitentools (Übergabe an die Kalkulation) oder des Lagerplaners (JSON für die Kalkulation). Ziehen der Datei auf das Fenster geht auch.</p>';
    else {
      h += '<div class="tw"><table class="tb"><thead><tr><th>Eintrag</th><th>Schritt</th><th>Führende Werte</th><th>Herkunft</th></tr></thead><tbody>' +
        V.map(function (v) {
          var x = v.x, reg = regVonEintrag(v.liste, x), w = (x.abgleich && x.abgleich.werte) || {};
          var felder = v.liste === 'personal' ? (x.herkunft === 'fremd' ? ['fteBrutto', 'stunden'] : ['fteBrutto', 'fteNetto']) : UE.FUEHREND[v.liste];
          var werte = felder.filter(function (f) { return f in w || (v.liste !== 'personal' && x[f] !== undefined); })
            .map(function (f) { return FELD_TEXT[f] + ' ' + feldWert(f, x[f]); }).join(' · ');
          var her = v.quelle === 'prozesszeitentool' ? [x.funktionPzt, x.schichtmodellName, x.land].filter(Boolean).join(' · ') : '';
          return '<tr><td class="name"><button type="button" class="lnk" data-go="' + esc(reg) + '" data-sel="' + esc(x.id) + '">' + esc(x.name || x.id) + '</button>' + (her ? '<span class="sub">' + esc(her) + '</span>' : '') + '</td>' +
            '<td>' + (REG_BY[reg] ? REG_BY[reg].n + ' ' + esc(REG_BY[reg].titel) : esc(reg)) + '</td><td>' + esc(werte || '–') + '</td><td>' + herkunftChip(x) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    h += '<p class="hinweis tt">Einträge, die ein Werkzeug nicht mehr liefert, entfernt die nächste Übernahme samt Verteilung. Einträge ohne Verknüpfung bleiben unberührt.</p></div>';
    return h;
  };

  // ───── Übergabe laden: Datei erkennen, ohne offene Kalkulation eine neue anlegen, Dialog zeigen ─────
  function ladeUebergabeDatei(file) {
    if (zuGross(file)) return;
    var fr = new FileReader();
    fr.onload = function () {
      var d = null; try { d = JSON.parse(String(fr.result)); } catch (e) { /* unten gemeldet */ }
      if (!d || !UE.erkenne(d)) { S.neuAusUebergabe = false; frage('Keine Übergabe', '<p>' + esc(file.name) + ' ist keine Übergabe des Prozesszeitentools oder des Lagerplaners. Eine Kalkulation öffnet „Datei → Öffnen …“.</p>'); return; }
      uebergabe(d, file.name);
    };
    fr.onerror = function () { S.neuAusUebergabe = false; frage('Datei lässt sich nicht lesen', '<p>' + esc(file.name) + '</p>'); };
    fr.readAsText(file);
  }
  function uebergabe(U, name) {
    U = UE.bereinige(U);   // beschädigte Datei: Unlesbares übergehen, im Dialog als Hinweis nennen
    // Leere Übergabe: Sie würde verknüpfte Einträge entfernen und nichts liefern
    if (UE.leer(U)) { S.neuAusUebergabe = false; frage('Übergabe ist leer', '<p>' + esc(name) + ' enthält ' + ({ prozesszeitentool: 'keine Funktionen', leitstand: 'keine Preisbausteine' }[UE.erkenne(U)] || 'keine Fläche, keine Investition und keine Fahrzeuganzahl') + '. Im Planungswerkzeug die Planung rechnen lassen und die Übergabe neu erzeugen.</p>'); return; }
    if (!S.P || S.neuAusUebergabe) {
      S.neuAusUebergabe = false;
      var P = leereAkte(), art = UE.erkenne(U);
      // Zeitraum, Name und Kunde aus dem Projekt der Übergabe (beide Werkzeuge); ältere Übergaben des Prozesszeitentools ohne
      // Projekt: ganze Jahre der Planung
      var pj = U.projekt || {};
      if (pj.sop && pj.eop) P.zeitraum = { sop: pj.sop, eop: pj.eop };
      else if (art === 'prozesszeitentool' && (U.jahre || []).length) P.zeitraum = { sop: U.jahre[0] + '-01-01', eop: U.jahre[U.jahre.length - 1] + '-12-31' };
      if (pj.name) P.kopf.name = pj.name;
      if (pj.kunde) P.kopf.kunde = pj.kunde;
      ['standort', 'nummer', 'kennung'].forEach(function (f) { if (typeof pj[f] === 'string' && pj[f]) P.kopf[f] = pj[f]; });
      lade(P, { titel: '' }, 'neu');
      melde('Neue Kalkulation für die Übergabe angelegt');
    }
    zeigeUebernahme(U, name);
  }

  // ───── Dialog: Vorschau, Zuordnung, Konflikte, Änderungen ─────
  var UD = null;
  function ueRechne() {
    var o = kopie(UD.o), basis = kopie(UD.o);
    basis.uebernehmen = []; delete basis.uebersteuerung;
    var f = UD.art === 'lagerplaner' ? UE.uebernimmLager : UD.art === 'leitstand' ? UE.uebernimmLeitstand : UE.uebernimm;
    UD.r = f(S.P, UD.U, o);
    UD.konflikte = (o.uebernehmen.length || o.uebersteuerung ? f(S.P, UD.U, basis) : UD.r).konflikte;
  }
  function ueSchluessel(z) { return UD.art === 'lagerplaner' ? z.lp : z.zeile; }
  function ueId(z) { return z.id || z.personal; }   // Kennung in der Kalkulation (Lagerplaner: id, Prozesszeitentool: personal)
  function normName(s) { return String(s || '').trim().toLowerCase().replace(/\s+/g, ' '); }
  function ueKandidaten(z) {
    // Bestehende Einträge ohne Verknüpfung, die zum neuen Eintrag passen (Liste, bei Positionen derselbe Kostenblock)
    var liste = UD.art === 'lagerplaner' ? z.liste : 'personal', neuX = (UD.r.projekt[liste] || []).filter(function (x) { return x.id === ueId(z); })[0];
    var belegt = {}; Object.keys(UD.o.zuordnung).forEach(function (k) { if (k !== ueSchluessel(z)) belegt[UD.o.zuordnung[k]] = true; });
    return (S.P[liste] || []).filter(function (x) {
      if (x.lp || x.pzt || belegt[x.id]) return false;
      return liste !== 'positionen' || !neuX || x.block === neuX.block;
    });
  }
  function ueVorschlaege() {
    UD.r.zuordnung.filter(function (z) { return z.neu; }).forEach(function (z) {
      var n = normName(z.name), ks = ueKandidaten(z);
      var k = ks.filter(function (x) { return normName(x.name) === n; })[0] ||
        ks.filter(function (x) { var m = normName(x.name); return m.length >= 4 && n.length >= 4 && (m.indexOf(n) >= 0 || n.indexOf(m) >= 0); })[0];
      if (k) { UD.o.zuordnung[ueSchluessel(z)] = k.id; UD.vorschlag[ueSchluessel(z)] = true; }
    });
  }
  // Geräte des Prozesszeitentools: bestehende Leasingpositionen (Betrieb) und Investitionen ohne Verknüpfung, die die Anzahl bekommen können
  function ueGeraetKandidaten(gid) {
    var belegt = {}; Object.keys(UD.o.geraeteZuordnung).forEach(function (k) { if (k !== gid) belegt[UD.o.geraeteZuordnung[k]] = true; });
    var out = [];
    (S.P.positionen || []).forEach(function (x) { if (x.block === 'opex' && x.art !== 'verbrauch' && !x.lp && !x.pzt && !belegt[x.id]) out.push({ x: x, liste: 'positionen' }); });
    (S.P.capex || []).forEach(function (x) { if (!x.lp && !x.pzt && !belegt[x.id]) out.push({ x: x, liste: 'capex' }); });
    return out;
  }
  function ueGeraeteVorschlaege() {
    (UD.r.geraete || []).filter(function (g) { return g.wie === 'neu'; }).forEach(function (g) {
      var n = normName(g.name), k = ueGeraetKandidaten(g.geraet).filter(function (c) { return normName(c.x.name) === n; })[0];
      if (k) { UD.o.geraeteZuordnung[g.geraet] = k.x.id; UD.gVorschlag[g.geraet] = true; }
    });
  }
  function zeigeUebernahme(U, name) {
    var art = UE.erkenne(U);
    UD = { U: U, art: art, name: name, vorschlag: {}, pbVorschlag: {}, gVorschlag: {}, o: { zeit: new Date().toISOString(), datei: name, zuordnung: {}, lohngruppen: {}, uebernehmen: [], preisbausteine: {}, geraete: {}, geraeteZuordnung: {} } };
    // Ohne eigene Preisbausteine schlägt der Dialog vor, die des Prozesszeitentools anzulegen
    if (art === 'prozesszeitentool' && !(S.P.preise || []).length) (U.pbs || []).forEach(function (p) { UD.o.preisbausteine[p.id] = 'neu'; UD.pbVorschlag[p.id] = true; });
    ueRechne(); ausVorgabe(); ueVorschlaege(); ueGeraeteVorschlaege(); ueRechne();
    var d = $('#dlg');
    d.classList.add('breit');
    zeichneUeDialog();
    d.onclose = function () {
      d.classList.remove('breit'); d.onchange = null;
      var D = UD; UD = null;
      ueFertig(D, d.returnValue || 'abbrechen');
    };
    d.onchange = ueDialogAenderung;
    d.returnValue = ''; d.showModal(); erklDialog(d);
    var p = d.querySelector('.btn.prim'); if (p) p.focus();
  }
  function ueDialogAenderung(e) {
    var el = e.target, k;
    if (ausAenderung(el)) k = null;
    else if ((k = el.getAttribute('data-ue-z')) !== null) { if (el.value) UD.o.zuordnung[k] = el.value; else delete UD.o.zuordnung[k]; delete UD.vorschlag[k]; }
    else if ((k = el.getAttribute('data-ue-pb')) !== null) { UD.o.preisbausteine[k] = el.value; delete UD.pbVorschlag[k]; }
    else if ((k = el.getAttribute('data-ue-g')) !== null) {
      delete UD.o.geraete[k]; delete UD.o.geraeteZuordnung[k]; delete UD.gVorschlag[k];
      if (el.value.slice(0, 2) === 'z:') UD.o.geraeteZuordnung[k] = el.value.slice(2); else UD.o.geraete[k] = el.value;
    }
    else if ((k = el.getAttribute('data-ue-lg')) !== null) { if (el.value) UD.o.lohngruppen[k] = /^\d+$/.test(el.value) ? +el.value : el.value; else delete UD.o.lohngruppen[k]; }
    else if ((k = el.getAttribute('data-ue-k')) !== null) { UD.o.uebernehmen = UD.o.uebernehmen.filter(function (x) { return x !== k; }); if (el.checked) UD.o.uebernehmen.push(k); }
    else if (el.hasAttribute('data-ue-alle')) UD.o.uebernehmen = el.checked ? UD.konflikte.map(function (c) { return c.id + '.' + c.feld; }) : [];
    else return;
    ueRechne(); ueZeichneSpaeter();
  }
  // Neu gezeichnet wird erst nach dem laufenden Ereignis: Tab ist dann schon im nächsten Feld angekommen, ein Klick auf „Übernehmen“ nicht abgeschnitten
  var ueZeiger = false, ueOffen = false;
  function ueZeichneSpaeter() { ueOffen = true; setTimeout(ueZeichneOffen, 0); }
  function ueZeichneOffen() {
    if (!ueOffen || ueZeiger || !UD || !$('#dlg').open) return;
    ueOffen = false;
    var stelle = ueStelle(document.activeElement), oben = $('#dlg .dlg-k').scrollTop; zeichneUeDialog(); $('#dlg .dlg-k').scrollTop = oben;
    var f = stelle && $('#dlg').querySelector(stelle); if (!f) return;
    f.focus({ preventScroll: true }); if (f.select) f.select();
  }
  function ueStelle(el) {
    if (!el || !$('#dlg').contains(el)) return '';
    var a = ['data-ue-z', 'data-ue-pb', 'data-ue-g', 'data-ue-lg', 'data-ue-k', 'data-ue-aus', 'data-ue-ausgrund', 'value'].filter(function (x) { return el.hasAttribute(x) && (x !== 'value' || el.tagName === 'BUTTON'); })[0];
    return a ? '[' + a + '="' + el.getAttribute(a).replace(/"/g, '\\"') + '"]' : el.hasAttribute('data-ue-alle') ? '[data-ue-alle]' : '';
  }
  document.addEventListener('pointerdown', function () { ueZeiger = true; }, true);
  ['pointerup', 'pointercancel'].forEach(function (a) { document.addEventListener(a, function () { ueZeiger = false; if (ueOffen) setTimeout(ueZeichneOffen, 0); }, true); });

  // Lesbare Änderungen aus V.unterschiede (Verwaltungsfelder des Abgleichs ausgeblendet)
  var UE_STILL = ['abgleich', 'uebersteuert', 'quelleFte', 'funktionPzt', 'schichtmodellName', 'ffzTyp', 'teile'];
  function ueGeaendert(a) { return !V.rauschen(a.alt, a.neu); }
  function ueAenderungen(r) {
    var out = [], gesehen = {};
    function eintrag(P, l, id) { return (P[l] || []).filter(function (x) { return x.id === id; })[0]; }
    function push(art, text) { if (gesehen[text]) return; gesehen[text] = 1; out.push({ art: art, text: text }); }
    r.aenderungen.filter(ueGeaendert).forEach(function (a) {
      var m = /^(personal|capex|positionen|overhead|preise)\[([^\]]+)\](?:\.(.+))?$/.exec(a.pfad);
      if (m) {
        var x = eintrag(r.projekt, m[1], m[2]) || eintrag(S.P, m[1], m[2]), name = x ? x.name || x.id : m[2];
        var wo = m[1] === 'positionen' && x ? TEXTE.block[x.block] || x.block : LISTE_TEXT[m[1]] || m[1];
        if (!m[3]) {
          if (a.alt === undefined) push('neu', name + ' (' + wo + ')' + ueKurz(m[1], a.neu));
          else push('weg', name + ' (' + wo + ')');
          return;
        }
        var teile = m[3].split('.'), f = teile[0];
        if (UE_STILL.indexOf(f) >= 0) return;
        if (f === 'arbeitszeit') { push('wert', name + ' · Arbeitszeit und Ausfall je Kopf ' + (a.neu === undefined && !teile[1] ? 'entfernt (Datei ohne Arbeitszeit)' : 'aus dem Prozesszeitentool')); return; }
        if (f === 'bedarf') { push('wert', name + ' · Bedarf: ' + (TEXTE.bedarf[a.neu] || a.neu || '–')); return; }
        if (f === 'lp' || f === 'pzt' || f === 'ls') { push('link', name + ' (' + wo + ') verknüpft mit ' + QUELLEN[{ lp: 'lagerplaner', pzt: 'prozesszeitentool', ls: 'leitstand' }[f]].dem); return; }
        var jahr = teile[1] && /^\d{4}$/.test(teile[1]) ? ' ' + teile[1] : '';
        if (ueWert(f, a.alt) === ueWert(f, a.neu)) return;
        push('wert', name + ' · ' + (FELD_TEXT[f] || f) + jahr + ': ' + ueWert(f, a.alt) + ' → ' + ueWert(f, a.neu));
        return;
      }
      if (/^quellen\b/.test(a.pfad)) return;
      if (a.pfad === 'verteilung') {   // die Kalkulation hatte noch keine Verteilung: je Eintrag eine Zeile
        var alle = {}; [a.alt, a.neu].forEach(function (m) { Object.keys(m || {}).forEach(function (id) { alle[id] = 1; }); });
        Object.keys(alle).forEach(function (id) {
          var y = ['personal', 'capex', 'positionen'].map(function (l) { return eintrag(r.projekt, l, id) || eintrag(S.P, l, id); }).filter(Boolean)[0];
          push('vt', 'Verteilung ' + (y ? y.name || y.id : id) + (!(a.neu || {})[id] ? ' entfernt' : !(a.alt || {})[id] ? ': Vorschlag aus den Stunden je Preisbaustein' : ' angepasst'));
        });
        return;
      }
      var v = /^verteilung\.([^.]+)/.exec(a.pfad);
      if (v) {
        var y = ['personal', 'capex', 'positionen'].map(function (l) { return eintrag(r.projekt, l, v[1]) || eintrag(S.P, l, v[1]); }).filter(Boolean)[0];
        var ganz = a.pfad === 'verteilung.' + v[1];
        push('vt', 'Verteilung ' + (y ? y.name || y.id : v[1]) + (ganz && a.neu === undefined ? ' entfernt' : ganz && a.alt === undefined ? ': Vorschlag aus den Stunden je Preisbaustein' : ' angepasst'));
        return;
      }
      var t = ueRest(a); if (t) push('wert', t);
    });
    return out;
  }
  // Gleiche Hinweise zu mehreren Einträgen („Name: Text“) als eine Zeile: „Text: Name, Name, …“
  function ueHinweise(hw) {
    var nachText = {}, out = [];
    hw.forEach(function (t) { var m = /^(.+?): (.+)$/.exec(t); if (m) (nachText[m[2]] = nachText[m[2]] || []).push(m[1]); });
    hw.forEach(function (t) {
      var m = /^(.+?): (.+)$/.exec(t), namen = m && nachText[m[2]];
      if (!namen || namen.length < 2) { out.push(t); return; }
      if (namen[0] !== m[1]) return;   // schon gebündelt
      out.push(m[2] + ': ' + namen.join(', '));
    });
    return out;
  }
  var PFAD_TEXT = { 'kalender.kundenAT': 'Arbeitstage des Kunden je Jahr', 'kopf.name': 'Projekt', 'kopf.kunde': 'Kunde', 'kopf.standort': 'Standort', 'kopf.nummer': 'Angebotsnummer' };
  // Übrige Änderungen der Akte; Projektkennung und Merker des Abgleichs sind nur für die Werkzeuge
  function ueRest(a) {
    var alt = ueWert('', a.alt), neu = ueWert('', a.neu);
    return /^kopf\.kennung$|(^|\.)abgleich(\.|$)/.test(a.pfad) || alt === neu ? '' : (PFAD_TEXT[a.pfad] || a.pfad) + ': ' + alt + ' → ' + neu;
  }
  function ueWert(f, v) { return v === undefined ? '–' : (typeof v === 'object' && v !== null && !Array.isArray(v) && !Object.keys(v).every(function (k) { return /^\d{4}$/.test(k); }) ? '…' : feldWert(f, v)); }
  function ueKurz(liste, x) {
    if (!x) return '';
    if (liste === 'capex') return ': ' + feldWert('menge', x.menge) + ' × ' + feldWert('preis', x.preis);
    if (liste === 'positionen') return ': ' + feldWert('menge', x.menge) + ' × ' + feldWert('preisMonat', x.preisMonat) + ' je Monat';
    if (liste === 'personal') return x.fteBrutto ? ': Brutto-FTE ' + feldWert('fteBrutto', x.fteBrutto) : (x.stunden ? ': Einsatzstunden ' + feldWert('stunden', x.stunden) : '');
    return '';
  }

  // Zelle „In der Kalkulation“ für ein Gerät, dessen Fahrzeugtyp auch der Lagerplaner liefert (ENTSCHEIDUNGEN Nr. 54)
  function ueGeraetLp(g, P) {
    var lx = (P.capex || []).concat(P.positionen || []).filter(function (x) { return x.id === g.id; })[0], name = esc(lx ? lx.name || lx.id : g.id);
    if (g.standorte) return '<span class="chip lp" title="Mehrere Standorte des Lagerplaners nennen denselben Fahrzeugtyp. Die Anzahl je Standort bleibt beim Lagerplaner.">Lagerplaner</span> ' + name + ' <span class="dim">(' + g.standorte + ' Standorte, zusammen ' + zahl(g.lpAnzahl) + ')</span>';
    return '<span class="chip lp" title="Der Lagerplaner liefert den Fahrzeugtyp. Die Anzahl kommt aus dem Prozesszeitentool, Beschaffung und Preis pflegt die Kalkulation.">Typ aus dem Lagerplaner</span> ' + name;
  }
  // Zeile der Zuordnung eines Preisbausteins: nicht zuordnen, neu anlegen oder ein bestehender der Kalkulation
  function uePbZeile(D, b, pbsK) {
    var k = b.pzt || b.ls;
    var w = D.o.preisbausteine[k], wert = w || (b.wie === 'neu' ? 'neu' : b.preis ? b.preis : '-');
    return '<tr><td class="name">' + esc(b.name) + '</td><td><select data-ue-pb="' + esc(k) + '" aria-label="Preisbaustein ' + esc(b.name) + '">' +
      '<option value="-"' + (wert === '-' ? ' selected' : '') + '>nicht zuordnen</option><option value="neu"' + (wert === 'neu' ? ' selected' : '') + '>neu anlegen</option>' +
      pbsK.map(function (q) { return '<option value="' + esc(q.id) + '"' + (wert === q.id ? ' selected' : '') + '>' + esc(q.name || q.id) + '</option>'; }).join('') + '</select>' +
      (D.pbVorschlag[k] || (!w && b.wie === 'name') ? ' <span class="chip pzt" title="' + (b.wie === 'name' ? 'gleicher Name' : 'Kalkulation ohne Preisbausteine') + '">Vorschlag</span>' : !w && b.wie === 'kennung' ? ' <span class="dim">gleiche Kennung</span>' : '') + '</td></tr>';
  }
  // Preisbausteine des Prozesszeitentools (Ziel der Stunden für den Vorschlag der Verteilung) oder des Leitstands (Ziel der Mengen)
  function uePreisbausteine(D, r, pzt, Qt) {
    var pbsK = S.P.preise || [];
    // Alle über ihre Kennung zugeordnet (erneute Übernahme) und nichts gewählt: nur eine Zeile, die Tabelle aufklappbar
    var pbFest = !Object.keys(D.o.preisbausteine).length && r.preisbausteine.every(function (b) { return b.wie === 'kennung'; });
    return (pbFest ? '<details class="rw ue-pb"><summary>Preisbausteine: alle ' + r.preisbausteine.length + ' über ihre Kennung zugeordnet</summary>' : '<h4>Preisbausteine</h4>') +
      '<p class="hinweis" style="margin-top:' + (pbFest ? '6px' : '0') + '">' + (pzt ? 'Die Stunden je Preisbaustein ergeben den Vorschlag für die Verteilung. Ohne Zuordnung bleiben die Stunden dieses Bausteins unverteilt.' +
      (!pbsK.length ? ' Die Kalkulation hat noch keine Preisbausteine: vorgeschlagen ist, sie aus dem Prozesszeitentool anzulegen (Mengen je Jahr danach unter ' + esc(schritt('preise')) + ').' : '') : 'Die Mengen je Jahr gehen an den zugeordneten Preisbaustein; ohne Gegenstück legt die Übernahme ihn an. Eine abweichende Menge der Kalkulation bleibt und erscheint als übersteuert.') + '</p>' +
      '<div class="tw"><table class="tb"><thead><tr><th>Aus ' + esc(Qt.dem) + '</th><th>In der Kalkulation</th></tr></thead><tbody>' +
      r.preisbausteine.map(function (b) { return uePbZeile(D, b, pbsK); }).join('') + '</tbody></table></div>' + (pbFest ? '</details>' : '');
  }
  // Anderes Projekt: steht oben im Dialog, nicht erst unter den Hinweisen
  function ueAchtung(r) { var t = r.hinweise.filter(function (x) { return /^Achtung/.test(x); }); return t.length ? '<p class="ue-achtung"><span class="chip gelb">Zu prüfen</span> ' + t.map(esc).join('; ') + '</p>' : ''; }
  function zeichneUeDialog() {
    var D = UD, r = D.r, Qt = QUELLEN[D.art], A = ueAenderungen(r), n = function (a) { return A.filter(function (x) { return x.art === a; }).length; };
    var U = D.U, kopf = [esc(D.name)];
    if (U.erstellt) kopf.push('erstellt ' + esc(datumZeit(U.erstellt)));
    if (U.preisstand && U.preisstand.datum) kopf.push('Preisstand ' + esc(U.preisstand.datum));
    if (U.projekt && U.projekt.nutzung && U.projekt.nutzung.id) kopf.push('Szenario ' + esc(U.projekt.nutzung.name || U.projekt.nutzung.id));
    if (U.projekt && U.projekt.name) kopf.push('Projekt ' + esc(U.projekt.name));
    var h = '<form method="dialog" class="ue-dlg"><div class="dlg-k"><h3>Übernahme aus ' + esc(Qt.dem) + '</h3><p class="dim">' + kopf.join(' · ') + '</p>' + ueAchtung(r) +
      '<div class="ue-sum"><span class="chip">' + n('neu') + ' neu</span><span class="chip">' + anz(n('wert'), 'Wert', 'Werte') + ' geändert</span><span class="chip">' + n('weg') + ' entfernt</span>' +
      (n('link') ? '<span class="chip">' + n('link') + ' verknüpft</span>' : '') + (n('vt') ? '<span class="chip">' + anz(n('vt'), 'Verteilung', 'Verteilungen') + '</span>' : '') +
      '<span class="chip ' + (D.konflikte.length ? 'gelb' : 'ok') + '">' + anz(D.konflikte.length, 'Konflikt', 'Konflikte') + '</span></div>';

    h += ausTabelle(r);
    // Zuordnung: neue Einträge, mit Vorschlag nach Namen; beim Prozesszeitentool die Lohngruppe neuer Funktionen
    var pzt = D.art === 'prozesszeitentool', zAlle = r.zuordnung.filter(function (z) { return z.neu || D.o.zuordnung[ueSchluessel(z)]; });
    // Beim Lagerplaner nur Einträge, für die es einen bestehenden Eintrag zum Verknüpfen gibt; die übrigen werden neu angelegt
    var zs = pzt ? zAlle : zAlle.filter(function (z) { return D.o.zuordnung[ueSchluessel(z)] || ueKandidaten(z).length; }), zRest = zAlle.length - zs.length;
    if (zs.length) {
      var lgs = Object.keys((S.P.lohn || {}).tarif || {}), zeilen = {};
      (U.zeilen || []).forEach(function (z) { zeilen[z.id] = z; });
      h += '<h4>Neue Einträge zuordnen</h4><p class="hinweis" style="margin-top:0">Ohne Zuordnung legt die Übernahme einen neuen Eintrag an. Ein bestehender Eintrag ohne Verknüpfung kann die Werte stattdessen bekommen; ' +
        'seine führenden Felder werden dann überschrieben.' + (pzt ? (lgs.length ? ' Neue Funktionen brauchen eine Lohngruppe; eine neue wird im Tarif angelegt.' : ' Neue Funktionen brauchen eine Lohngruppe; die Übernahme legt sie im Tarif an, den Stundenlohn danach unter ' + esc(schritt('kalender')) + ' Kalender & Lohn eintragen.') : '') +
        (zRest ? ' ' + zRest + ' weitere neue Einträge haben keinen passenden bestehenden Eintrag und werden neu angelegt.' : '') +
        '</p><div class="tw"><table class="tb"><thead><tr><th>Aus ' + esc(Qt.dem) + '</th><th>In der Kalkulation</th>' + (pzt ? '<th>Lohngruppe</th>' : '') + '</tr></thead><tbody>' +
        zs.map(function (z) {
          var k = ueSchluessel(z), wahl = D.o.zuordnung[k] || '', ks = ueKandidaten(z), x = (r.projekt[pzt ? 'personal' : z.liste] || []).filter(function (y) { return y.id === ueId(z); })[0];
          var sel = '<select data-ue-z="' + esc(k) + '" aria-label="Zuordnung ' + esc(z.name) + '"><option value="">neu anlegen' + (x ? ' (' + esc(pzt ? 'Personal' : x.block ? TEXTE.block[x.block] : 'Investition') + ')' : '') + '</option>' +
            ks.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === wahl ? ' selected' : '') + '>' + esc(c.name || c.id) + '</option>'; }).join('') + '</select>' +
            (D.vorschlag[k] ? ' <span class="chip pzt" title="gleicher oder ähnlicher Name">Vorschlag</span>' : '');
          var zz = zeilen[k], lg = '';
          if (pzt) {
            var fid = zz ? zz.funktionId : k, gw = D.o.lohngruppen[fid] !== undefined ? D.o.lohngruppen[fid] : zz && zz.lohngruppe;
            // Eingabe mit Vorschlagsliste: eine neue Lohngruppe legt die Übernahme im Tarif an (Stundenlohn danach unter Kalender & Lohn)
            lg = '<td>' + (wahl ? '<span class="dim">aus der Kalkulation</span>' : '<input type="text" class="kurz" list="ue-lg-liste" data-ue-lg="' + esc(fid) + '" value="' + esc(gw === undefined || gw === null ? '' : gw) + '" placeholder="z. B. 5" aria-label="Lohngruppe ' + esc(z.name) + '"' +
              (zz && zz.lohngruppe && D.o.lohngruppen[fid] === undefined ? ' title="Vorschlag aus der Qualifikation im Prozesszeitentool"' : '') + '>') + '</td>';
          }
          var was = pzt ? (zz ? zz.kalkulation + (zz.schichtmodell ? ' (' + zz.schichtmodell + ')' : '') : k) : ueLpName(k);
          return '<tr><td class="name">' + esc(was) + '<span class="sub">' + esc(pzt ? ueKurz('personal', x) : ueKurz(z.liste, x)).replace(/^: /, '') + '</span></td><td>' + sel + '</td>' + lg + '</tr>';
        }).join('') + '</tbody></table></div>' + (pzt ? '<datalist id="ue-lg-liste">' + lgs.map(function (g) { return '<option value="' + esc(g) + '">'; }).join('') + '</datalist>' : '');
    } else if (zRest) h += '<p class="hinweis">' + zRest + ' neue Einträge; in der Kalkulation gibt es keinen passenden bestehenden Eintrag zum Verknüpfen, sie werden neu angelegt.</p>';

    if ((pzt || D.art === 'leitstand') && (r.preisbausteine || []).length) h += uePreisbausteine(D, r, pzt, Qt);

    // Geräte des Prozesszeitentools: Anzahl je Jahr; Beschaffung und Preis gehören der Kalkulation
    if (pzt && (r.geraete || []).length) {
      var gU = {}; (U.geraete || []).forEach(function (g) { gU[g.id] = g; });
      h += '<h4>Geräte</h4><p class="hinweis" style="margin-top:0">Das Prozesszeitentool liefert die Anzahl je Jahr, der Lagerplaner den Typ der Flurförderzeuge, die Kalkulation Beschaffung und Preis.</p>' +
        '<div class="tw"><table class="tb" data-ue-geraete><thead><tr><th>Aus dem Prozesszeitentool</th><th>In der Kalkulation</th></tr></thead><tbody>' +
        r.geraete.map(function (g) {
          var gu = gU[g.geraet] || {}, az = Object.keys(gu.anzahl || {}).map(function (y) { return gu.anzahl[y]; }).filter(function (v) { return typeof v === 'number'; });
          var mn = az.length ? Math.min.apply(null, az) : g.anzahl, mx = az.length ? Math.max.apply(null, az) : g.anzahl;
          var sub = (mn === mx ? zahl(mx) : zahl(mn) + ' bis ' + zahl(mx)) + (mx === 1 ? ' Gerät' : ' Geräte'), zelle;
          if (g.wie === 'lagerplaner') {
            zelle = ueGeraetLp(g, r.projekt);
          } else {
            var zu = D.o.geraeteZuordnung[g.geraet], wert = zu ? 'z:' + zu : D.o.geraete[g.geraet] || (g.liste === 'capex' ? 'kauf' : 'leasing'), ks = ueGeraetKandidaten(g.geraet);
            var opt = function (v, t) { return '<option value="' + esc(v) + '"' + (v === wert ? ' selected' : '') + '>' + esc(t) + '</option>'; };
            zelle = '<select data-ue-g="' + esc(g.geraet) + '" aria-label="Beschaffung ' + esc(g.name) + '">' + opt('leasing', 'Leasing oder Miete (Position im Betrieb)') + opt('kauf', 'Kauf (Investition)') +
              ks.map(function (c) { return opt('z:' + c.x.id, 'bestehend: ' + (c.x.name || c.x.id)); }).join('') + opt('-', 'nicht übernehmen') + '</select>' +
              (D.gVorschlag[g.geraet] ? ' <span class="chip pzt" title="gleicher Name">Vorschlag</span>' : g.wie === 'bestand' && !D.o.geraete[g.geraet] ? ' <span class="dim">wie bisher</span>' : '');
          }
          return '<tr><td class="name">' + esc(g.name) + '<span class="sub">' + esc(sub) + '</span></td><td>' + zelle + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }

    // Konflikte: übersteuerte Werte, die das Werkzeug inzwischen anders liefert
    if (D.konflikte.length) {
      var alle = D.konflikte.every(function (c) { return D.o.uebernehmen.indexOf(c.id + '.' + c.feld) >= 0; });
      h += '<h4>Konflikte</h4><p class="hinweis" style="margin-top:0">Diese Werte sind in der Kalkulation übersteuert, und das Werkzeug liefert jetzt etwas anderes. Ohne Haken bleibt der Wert der Kalkulation.</p>' +
        '<div class="tw"><table class="tb"><thead><tr><th>Eintrag · Feld</th><th class="z">Kalkulation</th><th class="z">Zuletzt geliefert</th><th class="z">Jetzt geliefert</th><th>Begründung</th>' +
        '<th class="c"><label class="check"><input type="checkbox" data-ue-alle' + (alle ? ' checked' : '') + ' aria-label="Alle Werte des Werkzeugs übernehmen"><span>Werkzeug</span></label></th></tr></thead><tbody>' +
        D.konflikte.map(function (c) {
          var k = c.id + '.' + c.feld;
          return '<tr><td class="name">' + esc(c.name) + '<span class="sub">' + esc(FELD_TEXT[c.feld] || c.feld) + '</span></td><td class="z">' + esc(feldWert(c.feld, c.kalkulation)) + '</td><td class="z">' + esc(feldWert(c.feld, c.vorher)) + '</td>' +
            '<td class="z"><b>' + esc(feldWert(c.feld, c.jetzt)) + '</b></td><td>' + (c.begruendung ? esc(c.begruendung) : '<span class="amber">ohne Begründung</span>') + '</td>' +
            '<td class="c"><input type="checkbox" data-ue-k="' + esc(k) + '"' + (D.o.uebernehmen.indexOf(k) >= 0 ? ' checked' : '') + ' aria-label="Wert des Werkzeugs für ' + esc(c.name + ' ' + (FELD_TEXT[c.feld] || c.feld)) + ' übernehmen"></td></tr>';
        }).join('') + '</tbody></table></div>';
    }

    var MAX = 60;
    h += '<h4>Änderungen an der Kalkulation (' + A.length + ')</h4>' + (A.length ? '<ul class="dlg-liste ue-aend">' + A.slice(0, MAX).map(function (a) {
      return '<li class="' + a.art + '"><span class="ue-art">' + ({ neu: 'neu', weg: 'entfernt', wert: 'geändert', link: 'verknüpft', vt: 'Verteilung' }[a.art]) + '</span>' + esc(a.text) + '</li>';
    }).join('') + (A.length > MAX ? '<li>… und ' + (A.length - MAX) + ' weitere</li>' : '') + '</ul>' : '<p class="leer-text">Keine Änderung: Die Kalkulation entspricht bereits dieser Übergabe.</p>');
    var hw = ueHinweise(r.hinweise.filter(function (t) { return t.indexOf(' ist übersteuert und bleibt') < 0 && !/^Achtung/.test(t); }));
    if (hw.length) h += '<h4>Hinweise (' + hw.length + ')</h4><ul class="dlg-liste">' + hw.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>';
    h += '</div><div class="dlg-f">' + ueKnoepfe(A.length) + '</div></form>';
    $('#dlg').innerHTML = h;
  }
  function anz(k, eins, mehr) { return k + ' ' + (k === 1 ? eins : mehr); }
  function ueLpName(id) {
    var U = UD.U, x = (U.flaechen || []).concat(U.investitionen || [], U.ffz || []).filter(function (y) { return y.id === String(id).replace(/^.*\//, ''); })[0];
    return x ? x.name || id : (UD.r.posten || []).filter(function (y) { return y.lp === id; }).map(function (y) { return y.name; })[0] || id;
  }
  function wendeUebernahmeAn(D) {
    var A = ueAenderungen(D.r), Qt = QUELLEN[D.art];
    aendere(function () { UE.setzeVerzicht(D.r.projekt, D.U, D.art, ''); S.P = D.r.projekt; }, 'Übernahme aus ' + Qt.dem);
    geheZu('uebernahme');
    melde(A.length ? 'Übernommen aus ' + Qt.dem + ': ' + A.length + ' Änderung' + (A.length === 1 ? '' : 'en') : 'Stand der Übernahme vermerkt');
  }
