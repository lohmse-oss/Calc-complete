  /* Preisbausteine & Mengen. Tabelle mit Mengen je Jahr, Detail mit allen Feldern des Bausteins. */
  function ktVon(id) { return ok() ? S.R.kostentraeger.filter(function (p) { return p.id === id; })[0] : null; }
  function wahlZeile(view, id, sel, zellen, cls) {
    return '<tr class="wahl' + (sel === id ? ' sel' : '') + (cls ? ' ' + cls : '') + '" data-act="sel" data-view="' + view + '" data-id="' + esc(id) + '" data-toggle tabindex="0" aria-selected="' + (sel === id) + '">' + zellen + '</tr>';
  }
  // Tastatur: Enter/Leertaste auf einer wählbaren Zeile
  document.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('tr.wahl')) { e.preventDefault(); e.target.click(); } });

  ANSICHTEN.preise = function () {
    var P = S.P, js = jahre(), liste = P.preise || [], sel = S.sel.preise, R = ok() ? S.R : null;
    var h = ansichtKopf(REG_BY.preise, 'Jeder Preisbaustein ist ein Kostenträger. Mengen je Jahr; ein leeres Jahr gilt wie das Vorjahr.',
      '<button type="button" class="btn" data-act="pb-neu">+ Preisbaustein</button>');
    var zeigJahre = js.length <= 6;
    h += '<div class="card"><div class="tw"><table class="tb"><thead><tr><th>Preisbaustein</th><th>Abrechnung</th><th>Status</th>' +
      (zeigJahre ? js.map(function (j) { return '<th class="z">Menge ' + j + '</th>'; }).join('') : '<th>Mengen</th>') + '<th class="z">Preis</th><th class="z">Umsatz</th></tr></thead><tbody>';
    liste.forEach(function (p) {
      var kt = ktVon(p.id), q = kt ? kt.quelle : (p.preisVonHand !== undefined ? 'hand' : 'kalkulation');
      var getr = kt && !kt.imLaufzeitumsatz ? ' <span class="chip gelb">' + esc({ abruf: 'Abruf', unverbindlich: 'unverbindlich', alternative: 'Alternative', option: 'Option' }[kt.getrennt] || kt.getrennt) + '</span>' : '';
      h += wahlZeile('preise', p.id, sel, '<td class="name">' + esc(p.name || p.id) + (p.pcf ? '<span class="sub">PCF ' + esc(p.pcf) + '</span>' : '') + '</td><td>' + esc(TEXTE.art[p.art || 'stueck']) + (p.einheit ? ' · ' + esc(p.einheit) : '') + '</td>' +
        '<td>' + esc(TEXTE.status[p.status || 'plan']) + getr + '</td>' +
        (zeigJahre ? js.map(function (j) { var m = kt ? kt.mengen[j] : jwVorjahr(p.mengen, j, js, null); return '<td class="z">' + zahl(m, m % 1 ? 1 : 0) + '</td>'; }).join('') : '<td>' + esc(verlaufKurz(p.mengen, 'zahl', { dez: 0 })) + '</td>') +
        '<td class="z">' + (kt ? euroPreis(kt.preis, kt) : '–') + (q !== 'kalkulation' ? '<span class="sub"><span class="chip' + (q === 'hand' ? ' abw' : '') + '">' + esc(TEXTE.quelle[q]) + '</span></span>' : '') + '</td><td class="z">' + (kt ? euro(kt.umsatz) : '–') + '</td>');
    });
    // automatisch angelegter Einmalpreis der Implementierung
    if (R) R.kostentraeger.filter(function (p) { return p.auto; }).forEach(function (p) {
      h += '<tr><td class="name">' + esc(p.name) + '<span class="sub">automatisch aus ' + schritt('impl') + '</span></td><td>einmalig</td><td>Planmenge</td>' + (zeigJahre ? js.map(function (j) { return '<td class="z">' + zahl(p.mengen[j]) + '</td>'; }).join('') : '<td></td>') +
        '<td class="z">' + euroPreis(p.preis, p) + '</td><td class="z">' + euro(p.umsatz) + '</td></tr>';
    });
    if (!liste.length) h += '<tr><td colspan="' + (5 + (zeigJahre ? js.length : 1)) + '" class="leer-text">Noch kein Preisbaustein. Bausteine kommen aus dem PCF-Katalog bzw. dem Mengengerüst des Kunden.</td></tr>';
    h += '</tbody>' + (R ? '<tfoot><tr><td colspan="' + (3 + (zeigJahre ? js.length : 1)) + '">Laufzeitumsatz (Preis × Planmenge)</td><td></td><td class="z">' + euro(R.laufzeitumsatz.angebot) + '</td></tr></tfoot>' : '') + '</table></div>' +
      '<p class="hinweis">Zeile wählen für alle Felder des Bausteins. Ohne Merkmal ist der Preis kalkuliert: aus Kosten, Zuschlägen und Verteilung (' + schritt('verteilung') + ').</p></div>';
    var i = liste.findIndex(function (p) { return p.id === sel; });
    if (i >= 0) h += pbDetail(i);
    return h;
  };
  function pbDetail(i) {
    var P = S.P, p = P.preise[i], b = ['preise', i], kt = ktVon(p.id), andere = P.preise.filter(function (x) { return x.id !== p.id; });
    var h = '<div class="card detail"><div class="card-kopf"><h3>' + esc(p.name || p.id) + ' · Detail</h3><div class="aktionen"><span class="dim">Kennung ' + esc(p.id) + '</span>' +
      '<button type="button" class="btn klein weg" data-act="pb-weg" data-i="' + i + '">Löschen</button><button type="button" class="ib" data-act="zu" aria-label="Detail schließen">✕</button></div></div>';
    h += '<div class="felder">' + feld(b.concat('name'), 'Bezeichnung', 'text') + feld(b.concat('pcf'), 'Kennung im PCF-Katalog', 'text') +
      feld(b.concat('art'), 'Abrechnungsart', 'wahl', { werte: werteVon(TEXTE.art, K.ARTEN), leer: 'je Stück (Standard)' }) + feld(b.concat('einheit'), 'Einheit', 'text', { platzhalter: 'z. B. Palette' }) +
      feld(b.concat('status'), 'Mengenstatus', 'wahl', { werte: werteVon(TEXTE.status, K.STATUS), leer: 'Planmenge (Standard)' }) +
      feld(b.concat('preisregel'), 'Preisregel', 'wahl', { werte: werteVon(TEXTE.regel, K.REGELN), leer: 'wie das Angebot' }) +
      verlauf(b.concat('mengen'), 'Planmenge je Jahr', 'zahl', { erkl: p.art === 'monat' || p.art === 'jahr' || p.art === 'einmal' ? 'leer: aus der Abrechnungsart (Monate, Jahre, einmal)' : '' }) +
      verlauf(b.concat('mindestmengen'), 'Mindestmenge je Jahr (Vertrag)', 'zahl', { erkl: 'Mengen darunter zahlt der Kunde trotzdem (Risikosicht)' }) +
      '</div><h3 style="margin-top:14px">Preis</h3><div class="felder">' +
      verlauf(b.concat('preisVonHand'), 'Preis von Hand', 'euro', { einheit: '€', erkl: 'übersteuert den kalkulierten Preis; die Differenz steht in der Überleitung' }) +
      feld(b.concat('begruendung'), 'Begründung des Preises von Hand', 'text', { breit: true }) +
      feld(b.concat('nachkommastellen'), 'Nachkommastellen des Preises', 'ganz', { platzhalter: typeof P.nachkommastellen === 'number' ? 'wie das Angebot (' + P.nachkommastellen + ')' : 'automatisch' + (kt ? ' (' + kt.stellen + ')' : ''), erkl: '0 bis 4; automatisch: unter 10 € vier Stellen, sonst zwei' }) +
      feld(b.concat('bezug', 'id'), 'Bezug auf Preisbaustein', 'wahl', { werte: andere.map(function (x) { return [x.id, x.name || x.id]; }), leer: 'kein Bezug', nach: 'bezug', erkl: 'Preis = Preis des Bezugs × (1 + Anteil) + Aufschlag' }) +
      (p.bezug ? feld(b.concat('bezug', 'prozent'), 'Anteil am Bezug', 'pct') + feld(b.concat('bezug', 'aufschlag'), 'Aufschlag je Einheit', 'euro', { dez: 2 }) : '') +
      (p.status === 'abruf' ? feld(b.concat('funktion'), 'Funktion für den Stundensatz', 'wahl', { werte: (P.personal || []).map(function (f) { return [f.id, f.name || f.id]; }), leer: 'keine', erkl: 'Abruf wird mit dem Stundensatz der Funktion abgerechnet' }) +
        feld(b.concat('geraet'), 'Gerät für den Regiesatz', 'wahl', { werte: (P.positionen || []).filter(function (x) { return x.block === 'opex'; }).concat(P.capex || []).map(function (x) { return [x.id, x.name || x.id]; }), leer: 'keins', erkl: 'statt einer Funktion: Abruf eines Geräts (z. B. Stapler) mit dem Regiesatz zu Vollkosten' }) : '') +
      '</div><h3 style="margin-top:14px">Alternativen, Optionen, Lose</h3><div class="felder eng">' +
      feld(b.concat('gruppe'), 'Alternativgruppe', 'text') + feld(b.concat('aktiv'), 'Aktiv in der Gruppe', 'bool', { text: 'aktive Alternative' }) +
      feld(b.concat('option'), 'Option', 'bool', { text: 'nicht im Laufzeitumsatz' }) + feld(b.concat('los'), 'Los oder Bereich', 'text') + '</div>';
    // Mengenbänder
    var bd = p.baender || [], bp = kt && kt.baender || [];
    h += '<h3 style="margin-top:14px">Mengenbänder</h3>' + (bd.length ? '<div class="tw"><table class="tb"><thead><tr><th class="z">von (Anteil Planmenge)</th><th class="z">bis</th><th class="z">Bandpreis</th><th class="z">Selbstkosten/Einheit</th><th><span class="sr-only">Aktion</span></th></tr></thead><tbody>' +
      bd.map(function (x, k) { var r = bp[k] || {}; return '<tr><td class="z">' + eingabe(b.concat('baender', k, 'von'), 'pct', { klasse: 'zelle', label: 'Band ' + (k + 1) + ' von' }) + '</td><td class="z">' + eingabe(b.concat('baender', k, 'bis'), 'pct', { klasse: 'zelle', label: 'Band ' + (k + 1) + ' bis' }) + '</td>' +
        '<td class="z">' + euroPreis(r.preis, kt) + '</td><td class="z">' + euroPreis(r.selbstkostenJeEinheit, kt) + '</td><td class="c"><button type="button" class="ib weg" data-act="band-weg" data-i="' + i + '" data-k="' + k + '" aria-label="Band löschen">✕</button></td></tr>'; }).join('') +
      '</tbody></table></div>' : '<p class="hinweis">Keine Bänder: ein Preis für jede Menge.</p>') + '<button type="button" class="btn klein" style="margin-top:8px" data-act="band-neu" data-i="' + i + '">+ Band</button>';
    h += '</div>';
    return h;
  }
  AKTIONEN['pb-neu'] = function () {
    var id;
    aendere(function (P) {
      var ids = (P.preise || []).map(function (p) { return p.id; }), n = (P.preise || []).length + 1; while (ids.indexOf('pb' + n) >= 0) n++;
      id = 'pb' + n; (P.preise = P.preise || []).push({ id: id, name: 'Neuer Preisbaustein' });
    }, 'Preisbaustein angelegt');
    S.sel.preise = id; zeichne();
  };
  AKTIONEN['pb-weg'] = function (t) {
    var i = +t.getAttribute('data-i'), p = S.P.preise[i];
    frage('Preisbaustein löschen?', '<p>„' + esc(p.name || p.id) + '“ wird gelöscht, mit seinen Anteilen in der Verteilung. Rückgängig ist möglich.</p>', [{ wert: false, text: 'Abbrechen' }, { wert: true, text: 'Löschen', prim: true }]).then(function (ja) {
      if (!ja) return;
      aendere(function (P) { entfernePreisbaustein(P, p.id); P.preise.splice(i, 1); }, 'Preisbaustein ' + (p.name || p.id) + ' gelöscht');
      S.sel.preise = undefined;
    });
  };
  AKTIONEN['band-neu'] = function (t) { var i = +t.getAttribute('data-i'); aendere(function (P) { var p = P.preise[i]; (p.baender = p.baender || []).push(p.baender.length ? { von: p.baender[p.baender.length - 1].bis, bis: p.baender[p.baender.length - 1].bis + 0.2 } : { von: 0.8, bis: 1.2 }); }, 'Mengenband angelegt'); };
  AKTIONEN['band-weg'] = function (t) { var i = +t.getAttribute('data-i'), k = +t.getAttribute('data-k'); aendere(function (P) { P.preise[i].baender.splice(k, 1); if (!P.preise[i].baender.length) delete P.preise[i].baender; }, 'Mengenband gelöscht'); };
  // Bezug abgewählt: den ganzen Bezug entfernen (Anteil und Aufschlag ohne Bezug wären ein Fehler)
  NACH_AENDERUNG.bezug = function (P, p, v) { if (v === undefined) setze(P, pfad(p).slice(0, -1), undefined); };
