  /* Werte und Indizes: Beitragsregelwerk (Nr. 85), Preisindizes (Nr. 84), Nachweis und jährliche Prüfung zentraler Werte (Nr. 86).
   * Gerechnet in src/kosten-zusatz.js und src/werteregister.js. */
  function heute() { return new Date().toISOString().slice(0, 10); }
  var INDEX_ARTEN = { lohn: 'Lohn', overhead: 'Gehälter indirektes Personal', fremdpersonal: 'Fremdpersonal', opex: 'Betrieb & Leasing', miete: 'Flächen & Miete', fremd: 'Fremdleistungen', sopro: 'Sonderprozesse' };
  var WERT_STAND = { gueltig: ['ok', 'geprüft'], ohne: ['', 'ohne Nachweis'], geaendert: ['gelb', 'Wert geändert'], faellig: ['gelb', 'Prüfung fällig'], abgelaufen: ['gelb', 'abgelaufen'] };
  function indexWahl() { return (S.P.indizes || []).map(function (x) { return [x.id, x.name || x.id]; }); }
  function namenFragen(titel, text, knopf) {
    return frage(titel, '<p>' + text + '</p><div class="felder eng"><div class="feld"><label for="w-von">Name</label><input type="text" id="w-von" value="' + esc((S.P.kopf || {}).bearbeiter || '') + '" autocomplete="off"></div></div>', [{ wert: true, text: knopf, prim: true }, { wert: null, text: 'Abbrechen' }]).then(function (w) {
      var von = w ? $('#w-von').value.trim() : ''; if (w && !von) melde('Nicht gespeichert: Name fehlt'); return von;
    });
  }

  // ───── Beitragsregelwerk ─────
  function beitragKarte(P) {
    var L = P.lohn || {}, B = L.beitraege, W = KZ.beitraege(L), b = ['lohn', 'beitraege'], T = B && B.bestandteile || [], j0 = String(jahre()[0] || '');
    var h = '<div class="card" id="beitraege"><div class="card-kopf"><h3>Sozialversicherung des Arbeitgebers</h3><div class="aktionen">' + (W ? '<span class="chip ok">Regelwerk ' + pct(W.sv, 2) + '</span>' : '<span class="chip gelb" title="Ein Satz für alle, ohne Bemessungsgrenzen">Grobannahme ' + pct(L.svAG, 2) + '</span>') + ' <button type="button" class="btn klein" data-act="bt-neu">+ Bestandteil</button></div></div>' +
      '<p class="hinweis tt" data-an="Sozialversicherung des Arbeitgebers">Das Regelwerk gilt für ein Land und eine Gesellschaft: Beitragssätze des Arbeitgebers, Bemessungsgrenzen und welche Bestandteile auch auf steuerfreie Zuschläge anfallen. Mit Bestandteilen ersetzt ihre Summe den Satz unter Kalender & Lohn. Die Grenzen wirken auf die Jahresgehälter des indirekten Personals. Nicht enthalten: Zusatzbeitrag einzelner Kassen, Übergangsbereich, Umlagen mit Erstattung.</p>';
    if (!T.length) return h + '</div>';
    h += '<div class="felder eng">' + feld(b.concat('land'), 'Land', 'text') + feld(b.concat('gesellschaft'), 'Gesellschaft', 'text') + feld(b.concat('quelle'), 'Quelle', 'text') + feld(b.concat('stand'), 'Stand', 'datum') + feld(b.concat('gueltigAb'), 'Gültig ab', 'datum') + feld(b.concat('gueltigBis'), 'Gültig bis', 'datum') + '</div>';
    return h + '<div class="tw" style="margin-top:10px"><table class="tb"><thead><tr><th>Bestandteil</th><th class="z">Satz Arbeitgeber</th><th class="z" title="Beitragsbemessungsgrenze je Jahr, leer: keine">Grenze je Jahr</th><th class="c" title="fällt auch auf steuerfreie Zuschläge an, z. B. Unfallversicherung">auf steuerfreie Zuschläge</th><th><span class="sr-only">Aktion</span></th></tr></thead><tbody>' + T.map(function (x, i) {
      var p = b.concat('bestandteile', i), g = x.grenzeJahr && typeof x.grenzeJahr === 'object';
      return '<tr><td>' + eingabe(p.concat('name'), 'text', { klasse: 'zelle', label: 'Bestandteil ' + (i + 1) }) + '</td><td class="z">' + eingabe(p.concat('satz'), 'pct', { klasse: 'zelle', label: 'Satz ' + (x.name || i + 1) }) + '</td><td class="z">' + eingabe(p.concat('grenzeJahr').concat(g ? [j0] : []), 'euro', { klasse: 'zelle', dez: 0, label: 'Grenze ' + (x.name || i + 1) }) + '</td>' +
        '<td class="c">' + eingabe(p.concat('aufSteuerfrei'), 'bool', { label: 'auf steuerfreie Zuschläge ' + (x.name || i + 1) }) + '</td><td class="c"><button type="button" class="ib weg" data-act="bt-weg" data-i="' + i + '" aria-label="Bestandteil löschen">✕</button></td></tr>';
    }).join('') + '</tbody></table></div></div>';
  }
  AKTIONEN['bt-neu'] = function () { aendere(function (P) { P.lohn = P.lohn || {}; var B = P.lohn.beitraege = P.lohn.beitraege || { land: (P.kalender || {}).land || '' }; (B.bestandteile = B.bestandteile || []).push({ name: '' }); }, 'Bestandteil angelegt'); };
  AKTIONEN['bt-weg'] = function (t) { var i = +t.getAttribute('data-i'); aendere(function (P) { var B = P.lohn.beitraege; B.bestandteile.splice(i, 1); if (!B.bestandteile.length) delete P.lohn.beitraege; }, 'Bestandteil gelöscht'); };

  // Hinweise an den Feldern unter Kalender & Lohn: was gilt, wenn Regelwerk oder Index sie ersetzen
  function svHinweis() { var W = KZ.beitraege(S.P.lohn); return { erkl: W ? 'ersetzt durch das Beitragsregelwerk (' + pct(W.sv, 2) + ') unter Werte & Indizes' : 'Grobannahme ohne Bemessungsgrenzen; genauer mit dem Beitragsregelwerk unter Werte & Indizes' }; }
  function ersetztDurchIndex(art) {
    var id = (S.P.indexZuordnung || {})[art], x = (S.P.indizes || []).filter(function (y) { return y.id === id; })[0];
    return x ? { erkl: 'ersetzt durch den Index „' + (x.name || x.id) + '“ unter Werte & Indizes' } : {};
  }

  // ───── Preisindizes ─────
  function indexKarte(P) {
    var L = P.indizes || [], js = jahre().slice(1), h = '<div class="card" id="indizes"><div class="card-kopf"><h3>Preisindizes</h3><div class="aktionen"><button type="button" class="btn klein" data-act="ix-neu">+ Index</button></div></div>' +
      '<p class="hinweis tt" data-an="Preisindizes">Veränderung der Kosten zum Vorjahr je Kostenart, mit Quelle und Freigabe. Leere Jahre gelten wie das Jahr davor. Ein Index ersetzt Lohnsteigerung, Gehaltssteigerung oder Inflation; die eigene Steigerung einer Lohngruppe und eigene Sätze des Dienstleisters gehen vor. Die Preisanpassung gegenüber dem Kunden bleibt davon unberührt: Sie folgt der Preisregel.</p>';
    if (!L.length) return h + '</div>';
    h += '<div class="tw"><table class="tb"><thead><tr><th>Index</th><th>Quelle</th><th class="z">Bezugsjahr</th>' + js.map(function (j) { return '<th class="z">' + j + '</th>'; }).join('') + '<th>Freigabe</th><th><span class="sr-only">Aktion</span></th></tr></thead><tbody>' + L.map(function (x, i) {
      var b = ['indizes', i], fr = x.freigabe, fest = istZahl(x.werte);
      return '<tr><td>' + eingabe(b.concat('name'), 'text', { klasse: 'zelle', label: 'Name Index ' + (i + 1) }) + '</td><td>' + eingabe(b.concat('quelle'), 'text', { klasse: 'zelle', label: 'Quelle ' + (x.name || i + 1) }) + '</td><td class="z">' + eingabe(b.concat('bezugsjahr'), 'ganz', { klasse: 'zelle', label: 'Bezugsjahr ' + (x.name || i + 1) }) + '</td>' +
        js.map(function (j, k) { return '<td class="z">' + eingabe(b.concat('werte', String(j)), 'pct', { klasse: 'zelle', label: (x.name || 'Index') + ' ' + j, wert: fest ? (k ? null : x.werte) : undefined, platzhalter: k ? 'wie davor' : '' }) + '</td>'; }).join('') +
        '<td>' + (fr && fr.von ? '<span class="chip ok" title="' + esc(datumDe(fr.datum)) + '">' + esc(fr.von) + '</span>' : '<button type="button" class="btn klein" data-act="ix-frei" data-i="' + i + '">Freigeben</button>') + '</td><td class="c"><button type="button" class="ib weg" data-act="ix-weg" data-i="' + i + '" aria-label="Index löschen">✕</button></td></tr>';
    }).join('') + '</tbody></table></div><h4 style="margin-top:12px">Index je Kostenart</h4><div class="felder eng">' + KZ.KOSTENARTEN_INDEX.map(function (k) { return feld(['indexZuordnung', k], INDEX_ARTEN[k], 'wahl', { werte: indexWahl(), leer: k === 'lohn' || k === 'overhead' ? 'Steigerung unter Lohn' : k === 'fremdpersonal' ? 'keine Steigerung' : 'Inflation je Position' }); }).join('') + '</div>';
    return h + '</div>';
  }
  AKTIONEN['ix-neu'] = function () { var n = 1, ids = (S.P.indizes || []).map(function (x) { return x.id; }); while (ids.indexOf('ix' + n) >= 0) n++; aendere(function (P) { (P.indizes = P.indizes || []).push({ id: 'ix' + n, name: 'Index ' + n, werte: {} }); }, 'Index angelegt'); };
  AKTIONEN['ix-weg'] = function (t) {
    var i = +t.getAttribute('data-i');
    aendere(function (P) {
      var id = P.indizes[i].id, Z = P.indexZuordnung || {}; P.indizes.splice(i, 1); if (!P.indizes.length) delete P.indizes;
      Object.keys(Z).forEach(function (k) { if (Z[k] === id) delete Z[k]; }); (P.positionen || []).forEach(function (p) { if (p.index === id) delete p.index; });
    }, 'Index gelöscht');
  };
  AKTIONEN['ix-frei'] = function (t) {
    var i = +t.getAttribute('data-i'), x = S.P.indizes[i]; if (!x.quelle || !x.bezugsjahr) { melde('Freigabe braucht Quelle und Bezugsjahr'); return; }
    namenFragen('Index freigeben', esc(x.name) + ' · ' + esc(x.quelle), 'Freigeben').then(function (von) { if (von) aendere(function (P) { P.indizes[i].freigabe = { von: von, datum: heute() }; }, 'Index freigegeben'); });
  };

  // ───── Nachweis und jährliche Prüfung ─────
  function registerWert(x) { return x && typeof x.wert === 'object' ? 'mehrere Werte' : x.art === 'zahl' ? ohneNull(zahl(x.wert, 2)) : pct(x.wert, 2); }
  function registerKarte(P) {
    var L = WR.liste(P, heute()), offen = WR.offene(P), fehlt = L.filter(function (x) { return x.zustand !== 'gueltig'; }).length;
    var h = '<div class="card" id="werteregister"><div class="card-kopf"><h3>Zentrale Werte</h3><div class="aktionen">' + (fehlt ? '<span class="chip">' + fehlt + ' ohne gültigen Nachweis</span> ' : '<span class="chip ok">alle geprüft</span> ') + '<button type="button" class="btn klein" data-act="wr-auftrag">KI-Vorlage …</button> <button type="button" class="btn klein" data-act="wr-lesen">Vorschläge einfügen …</button></div></div>' +
      '<p class="hinweis tt" data-an="Zentrale Werte">Jeder Wert braucht Quelle, Prüfer und jährlich eine neue Prüfung. Die KI-Vorlage fragt nur öffentlich belegbare Größen ab und enthält keine Daten des Projekts. Vorschläge gelten erst, wenn jemand sie mit Namen freigibt.</p>';
    if (offen.length) h += '<div class="tw"><table class="tb" id="wr-offen"><thead><tr><th>Vorschlag</th><th class="z">heute</th><th class="z">neu</th><th>Quelle</th><th>Stand</th><th><span class="sr-only">Aktion</span></th></tr></thead><tbody>' + offen.map(function (v) {
      var f = SD.FELDER.filter(function (x) { return x.pfad === v.pfad; })[0], alt = hole(P, v.pfad), t = function (w) { return istZahl(w) ? registerWert({ wert: w, art: f.art }) : w ? 'mehrere Werte' : '–'; };
      return '<tr><td title="' + esc(v.begruendung) + '"><b>' + esc(f.label) + '</b></td><td class="z">' + t(alt) + '</td><td class="z"><b>' + t(v.wert) + '</b></td><td class="kurz-t" title="' + esc(v.quelle) + '">' + esc(v.quelle) + '</td><td>' + datumDe(v.stand) + '</td><td class="c"><button type="button" class="btn klein" data-act="wr-frei" data-id="' + esc(v.id) + '">Freigeben</button> <button type="button" class="btn klein weg" data-act="wr-ab" data-id="' + esc(v.id) + '">Ablehnen</button></td></tr>';
    }).join('') + '</tbody></table></div>';
    return h + '<div class="tw" style="margin-top:10px"><table class="tb"><thead><tr><th>Wert</th><th class="z">gilt</th><th>Quelle</th><th>geprüft</th><th>gültig bis</th><th>Stand</th><th><span class="sr-only">Aktion</span></th></tr></thead><tbody>' + L.map(function (x) {
      var e = x.nachweis || {}, s = WERT_STAND[x.zustand];
      return '<tr><td>' + esc(x.label) + '</td><td class="z">' + registerWert(x) + '</td><td class="kurz-t" title="' + esc(e.quelle || '') + '">' + esc(e.quelle || '–') + '</td><td' + (e.von ? ' title="geprüft durch ' + esc(e.von) + '">' + datumDe(e.datum) : '>–') + '</td><td>' + (e.gueltigBis ? datumDe(e.gueltigBis) : '–') + '</td><td><span class="chip ' + s[0] + '">' + s[1] + '</span></td><td class="c"><button type="button" class="btn klein" data-act="wr-nachweis" data-pfad="' + x.pfad + '">Nachweis …</button></td></tr>';
    }).join('') + '</tbody></table></div></div>';
  }
  AKTIONEN['wr-nachweis'] = function (t) {
    var pf = t.getAttribute('data-pfad'), x = WR.liste(S.P, heute()).filter(function (y) { return y.pfad === pf; })[0], e = x.nachweis || {};
    var html = '<p><b>' + esc(x.label) + '</b> ' + registerWert(x) + '</p><div class="felder eng"><div class="feld breit"><label for="w-quelle">Quelle</label><input type="text" id="w-quelle" value="' + esc(e.quelle || '') + '" autocomplete="off"></div><div class="feld"><label for="w-bis">Gültig bis (optional)</label><input type="date" id="w-bis" value="' + esc(e.gueltigBis || '') + '"></div>' +
      '<div class="feld"><label for="w-von">Geprüft durch</label><input type="text" id="w-von" value="' + esc((S.P.kopf || {}).bearbeiter || '') + '" autocomplete="off"></div></div>';
    frage('Wert nachweisen', html, [{ wert: true, text: 'Geprüft', prim: true }, { wert: null, text: 'Abbrechen' }]).then(function (w) {
      if (!w) return;
      var n = { quelle: $('#w-quelle').value.trim(), gueltigBis: $('#w-bis').value, von: $('#w-von').value.trim(), datum: heute() };
      if (!n.quelle || !n.von) { melde('Nicht gespeichert: Quelle und Prüfer gehören dazu'); return; }
      aendere(function (P) { WR.weiseNach(P, pf, n); }, x.label + ' geprüft');
    });
  };
  AKTIONEN['wr-auftrag'] = function () {
    var t = WR.auftrag(S.P, heute());
    frage('KI-Vorlage', '<p>In das KI-Werkzeug Ihrer Wahl kopieren, die Antwort danach unter „Vorschläge einfügen“ übernehmen.</p><textarea id="wr-text" rows="14" style="width:100%" readonly>' + esc(t) + '</textarea>', [{ wert: true, text: 'Kopieren', prim: true }, { wert: null, text: 'Schließen' }]).then(function (w) {
      if (!w) return;
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { melde('Vorlage kopiert'); }, function () { melde('Kopieren nicht erlaubt; Text im Fenster markieren'); });
      else melde('Kopieren nicht möglich; Text im Fenster markieren');
    });
  };
  AKTIONEN['wr-lesen'] = function () {
    frage('Vorschläge einfügen', '<div class="feld breit"><label for="wr-antwort">Antwort der KI</label><textarea id="wr-antwort" rows="12" style="width:100%"></textarea></div>', [{ wert: true, text: 'Prüfen', prim: true }, { wert: null, text: 'Abbrechen' }]).then(function (w) {
      if (!w) return;
      var E = WR.lies(S.P, $('#wr-antwort').value, 'wv' + ((S.P.wertVorschlaege || []).length + 1));
      if (E.vorschlaege.length) aendere(function (P) { P.wertVorschlaege = (P.wertVorschlaege || []).concat(E.vorschlaege); }, E.vorschlaege.length + ' Vorschläge zur Freigabe');
      if (E.fehler.length) melde(E.vorschlaege.length + ' übernommen, ' + E.fehler.length + ' verworfen: ' + E.fehler[0]);
    });
  };
  function wrEntscheiden(t, frei) {
    var id = t.getAttribute('data-id'), v = WR.offene(S.P).filter(function (x) { return x.id === id; })[0];
    namenFragen(frei ? 'Vorschlag freigeben' : 'Vorschlag ablehnen', esc(v.quelle), frei ? 'Freigeben' : 'Ablehnen').then(function (von) { if (von) aendere(function (P) { (frei ? WR.gibFrei : WR.lehneAb)(P, id, von, heute()); }, frei ? 'Vorschlag freigegeben' : 'Vorschlag abgelehnt'); });
  }
  AKTIONEN['wr-frei'] = function (t) { wrEntscheiden(t, true); };
  AKTIONEN['wr-ab'] = function (t) { wrEntscheiden(t, false); };

  ANSICHTEN.werte = function () { return ansichtKopf(REG_BY.werte, 'Quelle, Gültigkeit und Freigabe der Werte, die jede Kalkulation braucht.') + registerKarte(S.P) + indexKarte(S.P) + beitragKarte(S.P); };

  // ───── Prüfungen ─────
  function wertePruefung(P, add) {
    var L = WR.liste(P, heute()), namen = function (X) { return X.map(function (x) { return x.label; }).join(', '); }, alt = L.filter(function (x) { return x.zustand !== 'gueltig' && x.zustand !== 'ohne'; }), ohne = L.filter(function (x) { return x.zustand === 'ohne'; });
    if (alt.length) add('gelb', 'Zentrale Werte neu prüfen (geändert, abgelaufen oder älter als ein Jahr): ' + namen(alt), 'werte', 'Regel');
    if (ohne.length) add('info', 'Zentrale Werte ohne Nachweis: ' + ohne.length + ' von ' + L.length, 'werte', 'Regel');
    var n = WR.offene(P).length; if (n) add('info', 'Vorschläge für zentrale Werte warten auf Freigabe: ' + n + '; sie wirken noch nicht', 'werte', 'Regel');
  }
  function indexPruefung(P, add) {
    var Z = P.indexZuordnung || {}, an = {}; Object.keys(Z).forEach(function (k) { an[Z[k]] = 1; }); (P.positionen || []).forEach(function (p) { if (p.index) an[p.index] = 1; });
    var L = (P.indizes || []).filter(function (x) { return an[x.id] && !(x.freigabe && x.freigabe.von); });
    if (L.length) add('gelb', 'Preisindizes ohne Freigabe: ' + L.map(function (x) { return x.name || x.id; }).join(', '), 'werte', 'Regel');
  }
  function svBekannt(P) { return !!KZ.beitraege(P.lohn) || typeof (P.lohn || {}).svAG === 'number'; }
  function beitragPruefung(P, add) {
    var L = P.lohn || {}, B = L.beitraege || {}, W = KZ.beitraege(L), Z = P.zeitraum || {};
    if (!W) { if (istZahl(L.svAG)) add('info', 'Sozialversicherung ' + pct(L.svAG, 2) + ' ist eine Grobannahme ohne Bemessungsgrenzen; Regelwerk unter Werte & Indizes', 'werte', 'Regel'); return; }
    if (!B.quelle || !B.land) add('gelb', 'Beitragsregelwerk ohne Land oder Quelle', 'werte', 'Regel', { feld: 'lohn.beitraege.' + (B.land ? 'quelle' : 'land') });
    if ((B.gueltigBis && B.gueltigBis < Z.sop) || (B.gueltigAb && B.gueltigAb > Z.sop)) add('gelb', 'Beitragsregelwerk gilt zum SOP nicht (' + (B.gueltigAb ? 'ab ' + datumDe(B.gueltigAb) : '') + (B.gueltigBis ? ' bis ' + datumDe(B.gueltigBis) : '') + ')', 'werte', 'Regel', { feld: 'lohn.beitraege.gueltigBis' });
    if (B.land && (P.kalender || {}).land && B.land.toUpperCase() !== P.kalender.land.toUpperCase()) add('gelb', 'Beitragsregelwerk für ' + B.land + ', Kalender für ' + P.kalender.land, 'werte', 'Regel', { feld: 'lohn.beitraege.land' });
  }
