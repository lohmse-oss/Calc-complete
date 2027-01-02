  /* Abgabe: Management-Summary (OtO), Stände & Freigabe nach vier Augen (src/varianten.js), Angebotsunterlage mit Preisanlage und
   * Kostenausweis im Format des Kunden. Abgegeben wird ein eingefrorener Stand; der Arbeitsstand ergibt nur einen Entwurf. */
  var ROLLEN_TEXT = { kalkulation: 'Kalkulation', vertriebsleitung: 'Vertriebsleitung', geschaeftsfuehrung: 'Geschäftsführung' };
  var ERGEBNIS_TEXT = { offen: 'offen', gewonnen: 'gewonnen', verloren: 'verloren', zurueckgezogen: 'zurückgezogen' };
  // Ziel der Gesellschaft und Risikozuschlag getrennt nennen: Verglichen wird mit der Summe (Nr. 6). Die Rundung der Preise zählt nicht als Verfehlen (Nr. 96)
  function zielText(marge, ziel) { return K.haeltZiel(marge, ziel) ? 'gehalten' : 'unterschritten um ' + pct(ziel - marge, ziel - marge < 0.001 ? 2 : 1); }
  function zielWert(roh, ziel) { return pct(roh) + (ziel - roh >= 0.0005 ? ' + ' + pct(ziel - roh) + ' Risiko' : ''); }
  function datumDe(d) { return d && /^\d{4}-\d\d-\d\d$/.test(d) ? d.slice(8, 10) + '.' + d.slice(5, 7) + '.' + d.slice(0, 4) : (d || '–'); }
  function waehrungsWert(v) { var o = S.R.oto; return o.waehrung && o.waehrung !== 'EUR' ? zahl(v * (o.kurs || 1), 0) + ' ' + esc(o.waehrung) : euro(v); }

  // ───── Management-Summary ─────
  ANSICHTEN.summary = function () {
    var P = S.P, k = P.kopf || {};
    var h = ansichtKopf(REG_BY.summary, 'Die Werte für die Entscheidungsvorlage (OtO) auf einer Seite.', '<button type="button" class="btn" data-act="mappe-ergebnis" title="Legt die Werte dieser Seite als Ergebnis der Kalkulation in die Projektmappe (ohne Ordner als Datei zum Herunterladen). Der Leitstand zeigt sie an."' + (ok() ? '' : ' disabled') + '>In die Projektmappe freigeben</button><button type="button" class="btn" data-act="drucken">Drucken …</button>');
    if (!ok()) return h + '<div class="card"><p class="leer-text">Die Kalkulation ist gesperrt; erst die Fehler in den Prüfungen beheben.</p></div>';
    var R = S.R, O = R.oto, U = R.ueberleitung, f = freigabeJetzt(), js = R.jahre;
    h += '<div class="card"><h3>' + esc(titel() || 'Kalkulation') + '</h3><div class="felder eng">' + anzeige('Kunde', esc(k.kunde || '–')) + anzeige('Standort', esc(k.standort || '–')) +
      anzeige('Laufzeit', datumDe(P.zeitraum.sop) + ' bis ' + datumDe(P.zeitraum.eop), { erkl: zahl(R.laufzeitMonate, 1) + ' Monate' }) + anzeige('Preisregel', esc(TEXTE.regel[P.preisregel || 'festpreis'])) +
      anzeige('Freigabe', esc(FREIGABE[f.stufe] || f.stufe), { erkl: esc(f.grund) }) + anzeige('Stammdaten', esc(P.stammdatenStand || '–')) + '</div>' + (rwVermerk(P, R) ? '<p class="vermerk" id="sum-rw">' + esc(rwVermerk(P, R)) + '. Die Einträge stehen unter ' + esc(REG_BY.projekt.titel) + ' (' + schritt('projekt') + ').</p>' : '') + '</div>';
    h += '<div class="card"><h3>OtO-Werte p. a.' + (O.waehrung && O.waehrung !== 'EUR' ? ' (' + esc(O.waehrung) + ', Kurs ' + zahl(O.kurs, 4) + ')' : '') + '</h3><div class="tw"><table class="tb"><thead><tr><th><span class="sr-only">Kennzahl</span></th><th class="z">Angebot</th><th class="z" title="Preis ohne Verhandlungsaufschlag">Walkaway</th></tr></thead><tbody>' +
      '<tr><td>Umsatz p. a.</td><td class="z">' + waehrungsWert(O.angebot.umsatz) + '</td><td class="z">' + waehrungsWert(O.walkaway.umsatz) + '</td></tr>' +
      '<tr><td>Gross Profit p. a.</td><td class="z">' + waehrungsWert(O.angebot.grossProfit) + '</td><td class="z">' + waehrungsWert(O.walkaway.grossProfit) + '</td></tr>' +
      '<tr><td>EBITA p. a.</td><td class="z">' + waehrungsWert(O.angebot.ebita) + '</td><td class="z">' + waehrungsWert(O.walkaway.ebita) + '</td></tr>' +
      '<tr><td>EBITA-Marge</td><td class="z">' + pct(O.angebot.ebitaMarge) + '</td><td class="z">' + pct(O.walkaway.ebitaMarge) + '</td></tr>' +
      '<tr><td>GP-Marge</td><td class="z">' + pct(O.angebot.gpMarge) + '</td><td class="z">' + pct(O.walkaway.gpMarge) + '</td></tr>' +
      '</tbody></table></div><div class="felder eng" style="margin-top:10px">' + anzeige('Investitionen', waehrungsWert(O.invest), { erkl: 'zuzüglich GWG ' + waehrungsWert(O.gwg) + ' (bis ' + euro(O.gwgGrenze) + ' je Stück)' }) +
      anzeige('Leasing p. a.', waehrungsWert(O.leasing)) + anzeige('Laufzeitumsatz', euro(R.laufzeitumsatz.angebot), { erkl: 'EBITA ' + euro(U.ebita) + ' · ' + pct(U.marge) }) +
      anzeige('Ziel-EBITA-Marge', istZahl(P.zielmarge) ? zielWert(P.zielmarge, U.zielWirksam) : '–', { erkl: istZahl(P.zielmarge) ? zielText(U.marge, U.zielWirksam) : 'nicht gesetzt' }) + '</div></div>';
    h += '<div class="card"><h3>Personal und Stundensätze</h3><div class="felder eng">' + anzeige('FTE gesamt', zahl(O.fte.gesamt, 2), { erkl: 'direkt ' + zahl(O.fte.direkt, 2) + ' · indirekt ' + zahl(O.fte.indirekt, 2) + ' (Mittel der Laufzeit)' }) +
      anzeige('Netto-Stunden je FTE', zahl(O.nettoStunden, 1), { erkl: 'produktive Stunden je Jahr' }) + anzeige('Umsatz je Stunde', euro(O.vollkostenStundensatz, 2), { erkl: 'Umsatz p. a. ÷ (FTE × Netto-Stunden); enthält Gewinn, Umlagen, Sachkosten und Fremdleistung, kein Stundenlohn und kein Kostensatz' }) +
      anzeige('Umsatz je FTE und Jahr', euro(O.umsatzJeFte)) + '</div>' + (R.regiesaetze.length ? '<h3 style="margin-top:12px">Regiesätze der Geräte</h3>' + regieTabelle(R.regiesaetze) : '') + '</div>';
    h += guvKarte(P, R) + kennzahlenKarte(P, R);
    var Op = R.option;
    if (Op && !Op.fehler) {
      h += '<div class="card"><h3>Optionszeitraum bis ' + datumDe(Op.bis) + '</h3><div class="felder eng">' + anzeige('Umsatz der Option', euro(Op.umsatz)) + anzeige('EBITA der Option', euro(Op.ebita), { erkl: pct(Op.marge) }) + '</div>' +
        '<div class="tw" style="margin-top:10px"><table class="tb"><thead><tr><th>Preisbaustein</th>' + Op.jahre.map(function (j) { return '<th class="z">' + j + (Op.monate[j] < 12 ? ' (' + zahl(Op.monate[j], 1) + ' Mon.)' : '') + '</th>'; }).join('') + '</tr></thead><tbody>' +
        Op.preise.map(function (p) { var kt = ktVon(p.id); return '<tr><td class="name">' + esc(p.name) + '</td>' + Op.jahre.map(function (j) { return '<td class="z">' + euroPreis(p.preise[j], kt) + '</td>'; }).join('') + '</tr>'; }).join('') +
        '<tr><td>EBITA-Marge</td>' + Op.jahre.map(function (j) { return '<td class="z">' + pct(Op.jeJahr[j].marge) + '</td>'; }).join('') + '</tr></tbody></table></div>' +
        '<ul class="hinweis">' + Op.hinweise.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '<li>Nicht im Laufzeitumsatz und nicht in der Freigabe.</li></ul></div>';
    } else if (Op && Op.fehler) h += '<div class="card"><h3>Optionszeitraum</h3><p class="hinweis">' + esc(Op.fehler.join('; ')) + '</p></div>';
    if (FUNKTIONEN.stammdaten) h += stammRichtwerte();
    return h;
  };

  // ───── Stände & Freigabe ─────
  var STAND_PRUEF = {};
  function standPruefung(st) { var k = st.id + '|' + st.pruefsumme; if (!STAND_PRUEF[k]) STAND_PRUEF[k] = V.pruefeStand(st); return STAND_PRUEF[k]; }
  function standIndex(id) { return (S.P.staende || []).findIndex(function (x) { return x.id === id; }); }
  ANSICHTEN.staende = function () {
    var P = S.P, L = P.staende || [], k = P.kopf || {};
    var h = ansichtKopf(REG_BY.staende, 'Ein eingefrorener Stand wird von einer zweiten Person freigegeben; jede spätere Änderung macht die Freigabe ungültig.');
    var summeJetzt = V.pruefsumme(stripVerwaltung(P)), gleich = L.filter(function (s) { return summeJetzt === s.pruefsumme; })[0];
    h += '<div class="card"><h3>Stand einfrieren</h3><div class="felder eng">' +
      '<div class="feld"><label for="st-titel">Titel</label><input type="text" id="st-titel" value="' + esc(S.standTitel || ('Runde ' + (L.length + 1))) + '" autocomplete="off"></div>' +
      '<div class="feld"><label for="st-bearb">Bearbeiter</label><input type="text" id="st-bearb" value="' + esc(k.bearbeiter || '') + '" placeholder="Name (Pflicht)" aria-required="true" title="Die Freigabe erteilt eine zweite Person; dafür muss feststehen, wer den Stand bearbeitet hat." autocomplete="off"></div></div>' +
      '<div class="aktionen" style="margin-top:10px"><button type="button" class="btn prim" data-act="st-frieren"' + (ok() ? '' : ' disabled') + '>Einfrieren</button>' +
      (gleich ? '<span class="dim" style="margin-left:10px">Der Arbeitsstand entspricht „' + esc(gleich.titel || gleich.id) + '“.</span>' : '') + '</div>' +
      (ok() ? '<p class="hinweis">Freigabestufe heute: <b>' + esc(FREIGABE[freigabeJetzt().stufe]) + '</b> – ' + esc(freigabeJetzt().grund) + '.</p>' : '<p class="hinweis red">Gesperrt: Eine Kalkulation mit Fehlern lässt sich nicht einfrieren.</p>') + '</div>';
    if (!L.length) h += '<div class="card"><h3>Stände</h3><p class="leer-text">Noch kein Stand eingefroren.</p></div>';
    else {
      h += '<div class="card"><h3>Stände</h3><div class="tw"><table class="tb"><thead><tr><th>Stand</th><th>Bearbeiter</th><th class="z">Laufzeitumsatz</th><th class="z">Marge</th><th>Freigabe</th><th>Prüfung</th><th><span class="sr-only">Aktion</span></th></tr></thead><tbody>' +
        L.map(function (s, i) {
          var pr = standPruefung(s), gueltig = V.freigabeGueltig(s), fg = s.freigabe;
          return '<tr><td class="name" style="white-space:nowrap">' + esc(s.titel || s.id) + ' ' + abgabeMarke(s) + '<span class="sub">' + datumDe(s.datum) + (s.stammdaten ? ' · Stammdaten ' + esc(s.stammdaten) : '') + '</span></td><td>' + esc(s.bearbeiter || '–') + '</td>' +
            '<td class="z">' + euro(s.kennzahlen.laufzeitumsatz) + '</td><td class="z">' + pct(s.kennzahlen.marge) + '</td>' +
            '<td>' + (gueltig ? '<span class="chip ok">freigegeben</span><span class="sub">' + esc(fg.durch) + ' (' + esc(ROLLEN_TEXT[fg.rolle]) + '), ' + datumDe(fg.datum) + '</span>' + (fg.annahmen ? '<span class="sub" title="' + esc(fg.annahmen) + '">Entscheidung zu Annahmen</span>' : '') + (fg.begruendung ? '<span class="sub" title="' + esc(fg.begruendung) + '">mit Begründung</span>' : '') : (fg ? '<span class="chip rot">ungültig</span>' : '<span class="chip">offen</span>') + '<span class="sub">Stufe ' + esc(FREIGABE[s.stufe] || s.stufe || '–') + '</span>') + '</td>' +
            '<td style="white-space:nowrap">' + (pr.unveraendert && pr.gleichesErgebnis ? '<span class="dot gruen"></span> unverändert' : '<span class="dot rot"></span> ' + esc(pr.unveraendert ? 'Kern rechnet anders' : 'verändert')) + '</td>' +
            '<td class="st-akt">' + (!gueltig && s.stufe !== 'gesperrt' ? '<button type="button" class="btn klein prim" data-act="st-freigeben" data-k="' + i + '">Freigeben</button>' : '') + abgabeKnopf(s, i) +
            '<button type="button" class="btn klein" data-go="angebot" data-sel="' + esc(s.id) + '">Anlage</button><button type="button" class="ib weg" data-act="st-weg" data-k="' + i + '" aria-label="Stand ' + esc(s.titel || s.id) + ' löschen">✕</button></td></tr>';
        }).join('') + '</tbody></table></div><p class="hinweis">Regulär genügt eine zweite Person aus der Kalkulation, „Zu prüfen“ verlangt dazu eine Begründung; Preise unter der Kalkulation brauchen die Vertriebsleitung (Ziel-EBITA-Marge gehalten) bzw. die Geschäftsführung; „gesperrt“ gibt niemand frei.</p></div>';
      if (L.length > 1) {
        var a = S.staendeVergleich || {}, von = L.filter(function (x) { return x.id === a.von; })[0] || L[L.length - 2], nach = L.filter(function (x) { return x.id === a.nach; })[0] || L[L.length - 1];
        var opts = function (sel, name) { return '<select id="st-' + name + '" data-stv="' + name + '" aria-label="Stand ' + name + '">' + L.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x === sel ? ' selected' : '') + '>' + esc(x.titel || x.id) + ' (' + datumDe(x.datum) + ')</option>'; }).join('') + '</select>'; };
        var C = V.vergleicheStaende(von, nach), E = aendTabelle(von.eingaben, nach.eingaben, 'vorher', 'nachher', 60);
        h += '<div class="card"><h3>Angebotsrunden vergleichen</h3><div class="felder eng"><div class="feld"><label for="st-von">von</label>' + opts(von, 'von') + '</div><div class="feld"><label for="st-nach">nach</label>' + opts(nach, 'nach') + '</div></div>' +
          '<div class="tw" style="margin-top:10px"><table class="tb"><thead><tr><th>Kennzahl</th><th class="z">' + esc(von.titel || von.id) + '</th><th class="z">' + esc(nach.titel || nach.id) + '</th><th class="z">Differenz</th></tr></thead><tbody>' +
          V.KENNZAHLEN.map(function (d) {
            var x = C.kennzahlen[d.id] || {}, fm = d.einheit === '%' ? function (v) { return pct(v); } : d.einheit === 'FTE' ? function (v) { return zahl(v, 2); } : euro;
            return '<tr><td>' + esc(d.label) + '</td><td class="z">' + fm(von.kennzahlen[d.id]) + '</td><td class="z">' + fm(nach.kennzahlen[d.id]) + '</td><td class="z">' + (istZahl(x.differenz) ? (d.einheit === '%' ? ppVz(x.differenz) : d.einheit === 'FTE' ? zahl(x.differenz, 2) : euroVz(x.differenz)) : '–') + '</td></tr>';
          }).join('') + '</tbody></table></div><h3 style="margin-top:12px">Geänderte Eingaben (' + E.anzahl + ')</h3>' + E.html + '</div>';
      }
    }
    // Ausgang
    var E = P.ergebnis || {};
    h += '<div class="card"><h3>Ausgang des Angebots</h3><div class="felder">' +
      feld('ergebnis.status', 'Ausgang', 'wahl', { werte: werteVon(ERGEBNIS_TEXT), leer: 'noch nicht entschieden' }) + feld('ergebnis.datum', 'Entscheidung am', 'datum') +
      feld('ergebnis.stand', 'Abgegebener Stand', 'wahl', { werte: L.map(function (x) { return [x.id, (x.titel || x.id) + ' (' + datumDe(x.datum) + ')']; }), leer: '–' }) +
      feld('ergebnis.wettbewerbspreis', 'Preisniveau des Wettbewerbs (Laufzeit)', 'euro', { dez: 0, erkl: 'soweit bekannt' }) + feld('ergebnis.wettbewerber', 'Wettbewerber', 'text') +
      feld('ergebnis.begruendung', 'Gründe des Kunden', 'textlang', { breit: true }) + '</div>' +
      (istZahl(E.wettbewerbspreis) && E.stand && standIndex(E.stand) >= 0 ? '<p class="hinweis">Abstand zum Wettbewerb: ' + euroVz(L[standIndex(E.stand)].kennzahlen.laufzeitumsatz - E.wettbewerbspreis) + ' (' + pct((L[standIndex(E.stand)].kennzahlen.laufzeitumsatz - E.wettbewerbspreis) / E.wettbewerbspreis) + ').</p>' : '') +
      '<p class="hinweis tt">Der Ausgang zählt nicht zu den Eingaben der Rechnung. Er ist die Grundlage für Richtwerte aus früheren Angeboten und die Nachkalkulation.</p></div>';
    return h;
  };
  function stripVerwaltung(P) { var o = kopie(P); delete o.varianten; delete o.staende; delete o.ergebnis; delete o.pruefvermerke; delete o.preisuntergrenze; return o; }
  document.addEventListener('change', function (e) {
    var el = e.target, w = el.getAttribute && el.getAttribute('data-stv'); if (!w) return;
    S.staendeVergleich = S.staendeVergleich || {}; S.staendeVergleich[w] = el.value; zeichne();
  });
  Object.assign(AKTIONEN, {
    'st-frieren': function () {
      var t = ($('#st-titel') || {}).value || '', b = (($('#st-bearb') || {}).value || '').trim();
      if (!b) { melde('Bitte den Bearbeiter eintragen. Ohne ihn lässt sich der Stand nicht freigeben.'); S.standTitel = t; var fb = $('#st-bearb'); if (fb) fb.focus(); return; }
      var st = V.friere(S.P, { titel: t.trim(), bearbeiter: b, freigabepunkte: freigabeFuerStand() });
      if (st.gesperrt) { melde('Einfrieren nicht möglich: ' + st.fehler[0]); return; }
      if ((S.P.staende || []).some(function (x) { return x.id === st.id; })) st.id += '-' + ((S.P.staende || []).length + 1);
      S.standTitel = '';
      aendere(function (P) { (P.staende = P.staende || []).push(st); if (b && !(P.kopf && P.kopf.bearbeiter)) setze(P, 'kopf.bearbeiter', b); }, 'Stand „' + (st.titel || st.id) + '“ eingefroren');
      melde('Stand „' + (st.titel || st.id) + '“ eingefroren');
    },
    'st-weg': function (t) {
      var k = +t.getAttribute('data-k'), s = S.P.staende[k];
      frage('Stand löschen?', '<p>„' + esc(s.titel || s.id) + '“' + (V.freigabeGueltig(s) ? ' ist freigegeben. ' : ' ') + 'Rückgängig geht.</p>', [{ wert: true, text: 'Löschen', prim: true }, { wert: null, text: 'Abbrechen' }]).then(function (w) {
        if (w) aendere(function (P) { P.staende.splice(k, 1); if (!P.staende.length) delete P.staende; }, 'Stand gelöscht');
      });
    },
    'st-freigeben': function (t) {
      var k = +t.getAttribute('data-k'), s = S.P.staende[k], noetig = V.MINDESTROLLE[s.stufe], an = V.offeneAnnahmen(s), pu = V.offenePunkte(s);
      var html = '<p>Stand „' + esc(s.titel || s.id) + '“ vom ' + datumDe(s.datum) + ', bearbeitet von ' + esc(s.bearbeiter || '–') + '. Stufe: <b>' + esc(FREIGABE[s.stufe] || s.stufe) + '</b>' + (s.grund ? ' – ' + esc(s.grund) : '') + '.</p>' +
        '<div class="felder eng"><div class="feld"><label for="fg-durch">Freigegeben durch</label><input type="text" id="fg-durch" autocomplete="off"></div>' +
        '<div class="feld"><label for="fg-rolle">Rolle</label><select id="fg-rolle">' + V.ROLLEN.map(function (r) { return '<option value="' + r + '"' + (r === noetig ? ' selected' : '') + '>' + ROLLEN_TEXT[r] + '</option>'; }).join('') + '</select></div>' +
        '<div class="feld breit"><label for="fg-kommentar">Kommentar</label><input type="text" id="fg-kommentar" autocomplete="off"></div>' +
        (pu.length ? '<div class="feld breit"><label for="fg-begruendung">Begründung (Pflicht)</label><input type="text" id="fg-begruendung" autocomplete="off"><span class="erkl">Zu prüfen: ' + esc(pu.join('; ')) + '</span></div>' : '') +
        (an.length ? '<div class="feld breit"><label for="fg-annahmen">Entscheidung zu den Planungsannahmen (Pflicht)</label><input type="text" id="fg-annahmen" autocomplete="off"><span class="erkl">Nicht bestätigt: ' + esc(annahmenText(an)) + '</span></div>' : '') + '</div>' +
        '<p class="hinweis">Vier Augen: Wer den Stand bearbeitet hat, kann ihn nicht freigeben. Nötig ist mindestens: ' + esc(ROLLEN_TEXT[noetig] || '–') + '.</p>';
      frage('Stand freigeben', html, [{ wert: true, text: 'Freigeben', prim: true }, { wert: null, text: 'Abbrechen' }]).then(function (w) {
        if (!w) return;
        var r = V.freigeben(s, { durch: $('#fg-durch').value, rolle: $('#fg-rolle').value, kommentar: $('#fg-kommentar').value.trim(), annahmen: ($('#fg-annahmen') || {}).value, begruendung: ($('#fg-begruendung') || {}).value });
        if (!r.ok) { frage('Freigabe nicht möglich', '<ul>' + r.fehler.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>'); return; }
        aendere(function (P) { P.staende[k] = r.stand; }, 'Stand „' + (s.titel || s.id) + '“ freigegeben');
        arbeitMitFreigabe().then(function (mit) { melde('Freigegeben durch ' + r.stand.freigabe.durch + '.' + mit); });
      });
    }
  });

  // ───── Angebotsunterlage ─────
  function angebotQuelle() {
    var L = S.P.staende || [], id = S.sel.angebot;
    var s = L.filter(function (x) { return x.id === id; })[0];
    if (!s && id !== 'entwurf') s = L.filter(V.freigabeGueltig).slice(-1)[0];
    return s || null;
  }
  function angebotErgebnis(st) { return st ? K.rechne(st.eingaben, { excel: st.excel }) : S.R; }
  ANSICHTEN.angebot = function () {
    var P = S.P, L = P.staende || [], st = angebotQuelle(), E = V.exportDaten(st || P), EP = st ? st.eingaben : P, R = E.gesperrt ? null : angebotErgebnis(st);
    var h = ansichtKopf(REG_BY.angebot, 'Preisanlage aus einem freigegebenen Stand; aus dem Arbeitsstand entsteht nur ein Entwurf.',
      '<button type="button" class="btn" data-act="csv-angebot">Preisanlage (CSV)</button><button type="button" class="btn" data-act="drucken">Drucken …</button>');
    h += '<div class="card no-print"><div class="felder eng"><div class="feld"><label for="ang-quelle">Grundlage</label><select id="ang-quelle" data-angq="1">' +
      L.map(function (x) { return '<option value="' + esc(x.id) + '"' + (st === x ? ' selected' : '') + '>' + esc(x.titel || x.id) + ' (' + datumDe(x.datum) + ')' + (V.freigabeGueltig(x) ? ' · freigegeben' : ' · nicht freigegeben') + '</option>'; }).join('') +
      '<option value="entwurf"' + (!st ? ' selected' : '') + '>Arbeitsstand (Entwurf)</option></select></div>' + rsEingaben(R, st) + '</div></div>';
    if (E.gesperrt) return h + '<div class="card"><p class="leer-text">' + esc(E.fehler.join('; ')) + '</p></div>';
    var js = Object.keys((E.preise[0] || {}).preise || {}).map(Number), fest = js.length > 1 && E.preise.every(function (p) { return js.every(function (j) { return p.preise[j] === p.preise[js[0]]; }); });
    var plan = E.preise.filter(function (p) { return p.imLaufzeitumsatz; }), sonst = E.preise.filter(function (p) { return !p.imLaufzeitumsatz; });
    var stellen = function (p) { var r = R && !R.gesperrt ? R.kostentraeger.filter(function (x) { return x.id === p.id; })[0] : null; return r || { stellen: 2 }; };
    var tab = function (liste, mitMenge) {
      return '<div class="tw"><table class="tb"><thead><tr><th class="z">Nr.</th><th>Leistung</th><th>Einheit</th>' + (fest ? '<th class="z">Preis</th>' : js.map(function (j) { return '<th class="z">' + j + '</th>'; }).join('')) +
        (mitMenge ? '<th class="z">Menge Laufzeit</th>' : '<th>Abrechnung</th>') + '</tr></thead><tbody>' + liste.map(function (p, i) {
          var m = summe(js.map(function (j) { return (p.mengen || {})[j]; }));
          return '<tr><td class="z">' + (i + 1) + '</td><td class="name">' + esc(p.name || p.id) + '</td><td>' + esc(p.einheit || TEXTE.art[p.art] || '') + '</td>' +
            (p.staffel ? '<td colspan="' + (fest ? 1 : js.length) + '">' + staffelText(p.staffel, stellen(p)) + ' (' + STAFFEL_ART[p.staffel.art] + ', ' + STAFFEL_PERIODE[p.staffel.periode || 'jahr'] + ')</td>' : fest ? '<td class="z">' + euroPreis(p.preise[js[0]], stellen(p)) + '</td>' : js.map(function (j) { return '<td class="z">' + euroPreis(p.preise[j], stellen(p)) + '</td>'; }).join('')) +
            (mitMenge ? '<td class="z">' + zahl(m, 0) + '</td>' : '<td>' + esc(TEXTE.status[p.status] || '') + '</td>') + '</tr>';
        }).join('') + '</tbody></table></div>';
    };
    h += '<div class="card angebot"><div class="card-kopf"><h3>Preisanlage' + (E.entwurf ? ' – Entwurf' : '') + '</h3><div class="aktionen">' + (E.freigegeben ? '<span class="chip ok">freigegeben</span>' : '<span class="chip gelb">' + (E.entwurf ? 'Entwurf' : 'nicht freigegeben') + '</span>') + '</div></div>' +
      '<div class="felder eng">' + anzeige('Projekt', esc(((EP.kopf || {}).name) || titel() || '–')) + anzeige('Kunde', esc(((EP.kopf || {}).kunde) || '–')) + anzeige('Angebotsnummer', esc(((EP.kopf || {}).nummer) || '–')) +
      anzeige('Laufzeit', datumDe(EP.zeitraum.sop) + ' bis ' + datumDe(EP.zeitraum.eop)) + anzeige('Preisregel', esc(TEXTE.regel[EP.preisregel || 'festpreis']), { erkl: fest ? 'ein Preis für alle Jahre' : '' }) + anzeige('Preise gelten bis', EP.zeitraum.preiseBis ? datumDe(EP.zeitraum.preiseBis) : '–') + '</div>' +
      '<h3 style="margin-top:12px">Leistungen mit Planmenge</h3>' + tab(plan, true) +
      '<p class="hinweis">Laufzeitumsatz bei Planmengen: <b>' + euro(E.laufzeitumsatz.angebot) + '</b>. Preise netto zuzüglich Umsatzsteuer.</p>' +
      (sonst.length ? '<h3 style="margin-top:12px">Leistungen auf Abruf, Optionen, unverbindlich</h3>' + tab(sonst, false) : '') +
      (R && R.option && !R.option.fehler ? '<h3 style="margin-top:12px">Optionszeitraum bis ' + datumDe(R.option.bis) + '</h3><div class="tw"><table class="tb"><thead><tr><th>Leistung</th>' + R.option.jahre.map(function (j) { return '<th class="z">' + j + (R.option.monate[j] < 12 ? ' (' + zahl(R.option.monate[j], 0) + ' Mon.)' : '') + '</th>'; }).join('') + '</tr></thead><tbody>' +
        R.option.preise.map(function (p) { return '<tr><td class="name">' + esc(p.name) + '</td>' + R.option.jahre.map(function (j) { return '<td class="z">' + euroPreis(p.preise[j], stellen(p)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' : '') +
      rsKarte(EP, R) + '<p class="vermerk">' + esc(E.vermerk) + (E.stand ? ' · Prüfsumme ' + esc(E.stand.pruefsumme) : '') + (R && !R.gesperrt && rwVermerk(EP, R) ? '<br><span id="ang-rw">' + esc(rwVermerk(EP, R)) + '</span>' : '') + '</p></div>';
    h += kostenausweisKarte();
    return h;
  };
  document.addEventListener('change', function (e) { var el = e.target; if (el.getAttribute && el.getAttribute('data-angq')) { S.sel.angebot = el.value; zeichne(); } });
  function kostenausweisKarte() {
    var P = S.P, R = ok() ? S.R : null, KF = P.kundenformat || {};
    if (!zeige('kundenformat')) return '<div class="card no-print"><h3>Kostenausweis im Format des Kunden (Open Book)</h3><p class="hinweis">In „Einfach“ ausgeblendet. <button type="button" class="btn klein" data-act="stufe" data-s="voll">Alles anzeigen</button></p></div>';
    var h = '<div class="card no-print"><h3>Kostenausweis im Format des Kunden (Open Book)' + lightMarke('kundenformat') + '</h3>' +
      '<p class="hinweis tt">Offen (Entscheidung 10): Ob Selbstkosten oder Sätze des Kunden ausgewiesen werden, ist noch nicht festgelegt. Bis dahin hier je Angebot wählen; die Differenz zum Preis bleibt in der Überleitung sichtbar.</p><div class="felder">' +
      feld('kundenformat.ausweis', 'Regel des Ausweises', 'wahl', { werte: werteVon(TEXTE.ausweis, K.AUSWEIS), leer: 'Selbstkosten (Standard)' }) + feld('kundenformat.ohneZuordnung', 'Kategorie ohne Zuordnung', 'text', { platzhalter: 'Sonstiges' }) + '</div>' +
      '<h3 style="margin-top:12px">Kategorie des Kunden je Kostenart</h3><div class="felder eng">' + Object.keys(K.KOSTENARTEN).map(function (a) {
        return feld(['kundenformat', 'kategorien', a], K.KOSTENARTEN[a], 'text', { platzhalter: K.KOSTENARTEN[a] });
      }).join('') + '</div>';
    if (R) {
      var C = R.cbd, ks = KF.ausweis === 'kundensaetze';
      h += '<div class="tw" style="margin-top:10px"><table class="tb"><thead><tr><th>Kategorie</th><th class="z">Selbstkosten</th><th class="z">ausgewiesen</th>' + (ks ? '<th class="z">Satz des Kunden</th>' : '') + '<th class="z">Umsatz</th><th class="z">Differenz</th><th>Begründung</th></tr></thead><tbody>' +
        C.kategorien.map(function (z) {
          return '<tr><td class="name">' + esc(z.kategorie) + '</td><td class="z">' + euro(z.selbstkosten) + '</td><td class="z">' + euro(z.ausgewiesen) + '</td>' + (ks ? '<td class="z">' + eingabe(['kundenformat', 'saetze', z.kategorie], 'pct', { klasse: 'zelle', label: 'Satz ' + z.kategorie }) + '</td>' : '') +
            '<td class="z">' + euro(z.umsatz) + '</td><td class="z' + (Math.abs(z.differenz) > 0.5 ? ' neg' : '') + '">' + euro(z.differenz) + '</td><td>' + (Math.abs(z.differenz) > 0.5 ? eingabe(['kundenformat', 'begruendungen', z.kategorie], 'text', { klasse: 'zelle' + (z.begruendung ? '' : ' fehl-leer'), label: 'Begründung ' + z.kategorie }) : '') + '</td></tr>';
        }).join('') + '</tbody></table></div><p class="hinweis">Abgleich mit den Kosten der Kalkulation: ' + (C.abgleich.every(function (a) { return a.ok; }) ? 'jede Kategorie stimmt.' : 'Abweichungen in ' + C.abgleich.filter(function (a) { return !a.ok; }).map(function (a) { return esc(a.kategorie); }).join(', ') + '.') + ' Export der Zeilen: Export ▸ Kostenausweis CBD (CSV).</p>';
    }
    return h + '</div>';
  }
  AKTIONEN['csv-angebot'] = function () {
    var st = angebotQuelle(), E = V.exportDaten(st || S.P);
    if (E.gesperrt) { melde('Export nicht möglich: ' + E.fehler[0]); return; }
    herunterladen(dateiName(E.entwurf ? 'Preisanlage-Entwurf' : 'Preisanlage', '.csv'), angebotCsv(st, E), 'text/csv;charset=utf-8');
    melde('Preisanlage exportiert' + (E.entwurf ? ' (Entwurf)' : ''));
  };
  // Preisanlage als CSV aus einem Stand, ohne Stand aus dem Arbeitsstand
  function angebotCsv(st, E) {
    E = E || V.exportDaten(st || S.P);
    var js = Object.keys((E.preise[0] || {}).preise || {});
    var z = [['Nr', 'Leistung', 'Einheit', 'Status', 'Im Laufzeitumsatz'].concat(js.map(function (j) { return 'Preis ' + j; }), js.map(function (j) { return 'Menge ' + j; }))];
    E.preise.forEach(function (p, i) { z.push([i + 1, p.name, p.einheit || '', TEXTE.status[p.status] || p.status, p.imLaufzeitumsatz ? 'ja' : 'nein'].concat(js.map(function (j) { return p.preise[j]; }), js.map(function (j) { return (p.mengen || {})[j]; }))); });
    E.preise.filter(function (p) { return p.staffel; }).forEach(function (p) { z.push(['', p.name, 'Staffel ' + STAFFEL_ART[p.staffel.art] + ' ' + STAFFEL_PERIODE[p.staffel.periode || 'jahr'], staffelText(p.staffel, { stellen: 4 })]); });
    z = z.concat(rsCsv(st ? st.eingaben : S.P, angebotErgebnis(st)));
    z.push([], ['', 'Laufzeitumsatz', '', '', '', E.laufzeitumsatz.angebot], ['', E.vermerk]);
    var bis = ((st ? st.eingaben : S.P).zeitraum || {}).preiseBis; if (bis) z.push(['', 'Preise gelten bis', datumDe(bis)]);
    return csv(z);
  }
