  // ───── Anderes Ergebnis in der Projektmappe (Nr. 115) ─────
  // Vor jeder Freigabe wird die Mappe neu gelesen. Das neueste Ergebnis gilt als bekannt, wenn diese Datei es freigegeben oder schon
  // bestätigt hat (S.meta.ergebnis, steht in der Datei), wenn es die offene Datei als Herkunft nennt (Feld datei)
  // oder wenn es dasselbe sagt. Sonst hat jemand anders freigegeben: Eintrag der Mappe zum Nachfragen, sonst null.
  function anderesErgebnis(stand) {
    if (!MAPPE) return Promise.resolve(null);
    return mappeLesen(false).then(function () {
      var st = stand(), e = st.e; if (!e || st.gleich || e.zeit === Date.parse(S.meta.ergebnis)) return null;
      return e.daten.datei && e.daten.datei === S.meta.datei ? null : e;
    });
  }
  function anderesErgebnisText(e, d) {
    var alt = e.daten, wert = function (x, a, b) { return x && x[a] ? x[a][b] : null; };
    var z = [['Laufzeitumsatz', 'laufzeit', 'umsatz', euro], ['EBITA-Marge', 'laufzeit', 'marge', pct], ['EBITA p. a. (OtO)', 'oto', 'angebot', function (o) { return euro(o.ebita); }]];
    return '<p id="ergebnis-anders">Ein Ergebnis vom ' + esc(MP.wann(e.zeit)) + (e.von ? ', von ' + esc(e.von) : '') + ', stammt nicht aus dieser Datei. Mit Ihrer Freigabe gilt es im Leitstand nicht mehr.</p>' +
      '<div class="tw"><table class="tb"><thead><tr><th>Kennzahl</th><th class="z">in der Mappe</th><th class="z">Ihres</th></tr></thead><tbody>' + z.map(function (k) {
        return '<tr><td>' + k[0] + '</td>' + [alt, d].map(function (x) { var v = wert(x, k[1], k[2]); return '<td class="z">' + (v === null || v === undefined ? '–' : k[3](v)) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }

  // ───── Angebot abgeben (Nr. 116) ─────
  // Abgegeben wird ein freigegebener Stand, nicht der Arbeitsstand: Sein Ergebnis geht mit dem Vermerk abgabe als kalk-ergebnis in die
  // Mappe, die Preisanlage als CSV nach <Mappe>/angebot/. In der Akte steht er danach als „Abgegebener Stand“.
  var ANGEBOT_ORDNER = 'angebot';
  function abgabeVermerk(st) {
    var f = st.freigabe, o = { stand: st.id, titel: st.titel || st.id, datum: st.datum, pruefsumme: st.pruefsumme, durch: f.durch, rolle: f.rolle, freigegeben: f.datum };
    if (st.bearbeiter) o.bearbeiter = st.bearbeiter;
    return o;
  }
  // Entspricht der Arbeitsstand dem abgegebenen Stand?
  function abgabeGleich(d) { return !!(d.abgabe && d.abgabe.pruefsumme && V.pruefsumme(stripVerwaltung(S.P)) === d.abgabe.pruefsumme); }
  function abgabeErgebnis(st) {
    var d = ERG.ergebnis(st.eingaben, K.rechne(st.eingaben, { excel: st.excel }), { werkzeug: 'Kalkulationstool ' + VERSION, abgabe: abgabeVermerk(st) });
    var g = [st.grund].concat(V.offenePunkte(st), st.freigabe.begruendung ? 'begründet: ' + st.freigabe.begruendung : []).filter(Boolean);
    d.stufe = { stufe: st.stufe, grund: g.join('; ') };
    return d;
  }
  function preisanlageAblegen(st) {
    var name = dateiName('Preisanlage', '.csv'), text = angebotCsv(st), m = MAPPE;
    return MP.legeAb(m, ANGEBOT_ORDNER, name, text).then(function (r) {
      if (r.ok) return ' Preisanlage: ' + r.pfad + '.';
      herunterladen(name, text, 'text/csv;charset=utf-8');
      return ' Preisanlage heruntergeladen: ' + name + '.';
    });
  }
  function abgeben(st) {
    if (!V.freigabeGueltig(st)) { melde('Abgegeben wird nur ein freigegebener Stand.'); return Promise.resolve(null); }
    var pr = standPruefung(st); if (!pr.unveraendert || !pr.gleichesErgebnis) { melde('Der Stand rechnet heute anders als beim Einfrieren. Bitte neu einfrieren und freigeben.'); return Promise.resolve(null); }
    var sperre = tarifSperre(K.rechne(st.eingaben, { excel: st.excel })); if (sperre) { melde(sperre); return Promise.resolve(null); }
    var d = abgabeErgebnis(st), stand = function () { var e = MAPPE ? MP.neueste(MAPPE.eintraege, ERG.FORMAT) : null; return { e: e, gleich: !!e && ERG.vergleichbar(e.daten) === ERG.vergleichbar(d) }; };
    return anderesErgebnis(stand).then(function (e) {
      return frage('Angebot abgeben', '<p>„' + esc(st.titel || st.id) + '“, freigegeben von ' + esc(st.freigabe.durch) + ': Ergebnis und Preisanlage gehen ' + (MAPPE && MAPPE.handle ? 'in die Projektmappe „' + esc(MAPPE.name) + '“' : 'als Download auf Ihren Rechner, weil keine Projektmappe mit Schreibzugriff offen ist') + '.</p>' + (e ? anderesErgebnisText(e, d) : ''),
        [{ wert: true, text: e ? 'Trotzdem abgeben' : 'Abgeben', prim: !e }, { wert: null, text: 'Abbrechen', prim: !!e }]);
    }).then(function (ja) {
      if (!ja) return null;
      if ((S.P.ergebnis || {}).stand !== st.id) aendere(function (P) { P.ergebnis = Object.assign({}, P.ergebnis, { stand: st.id }); }, 'Stand „' + (st.titel || st.id) + '“ abgegeben');
      return ergebnisSchreiben(d).then(function (r) { return preisanlageAblegen(st).then(function (t) { melde((r.ok ? 'Abgegeben. ' : '') + r.text + t); return r; }); });
    });
  }
  AKTIONEN['st-abgeben'] = function (t) { var s = (S.P.staende || [])[+t.getAttribute('data-k')]; if (s) abgeben(s); };
  // Marke und Knopf in der Tabelle der Stände
  function abgabeMarke(s) { return (S.P.ergebnis || {}).stand === s.id ? '<span class="chip ok">abgegeben</span>' : ''; }
  function abgabeKnopf(s, i) {
    if (!V.freigabeGueltig(s)) return '';
    return '<button type="button" class="btn klein' + (abgabeMarke(s) ? '' : ' prim') + '" data-act="st-abgeben" data-k="' + i + '" title="Legt Ergebnis und Preisanlage dieses Stands in die Projektmappe. Der Leitstand zeigt das Angebot als abgegeben.">Abgeben …</button>';
  }
