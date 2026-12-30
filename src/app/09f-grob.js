  /* Grobkalkulation aus Fläche, Mengen und Richtwerten (U7 b, ENTSCHEIDUNGEN Nr. 40; Modul src/grobkalkulation.js).
   * Eingabe im Schnellstart, Kennzeichen „Richtwert“ an den erzeugten Einträgen mit Bestätigen, Vermerk des Kostenanteils aus
   * Richtwerten in Projekt, Summary und Angebotsunterlage. Die Freigabestufe ändert sich dadurch nicht. */
  var RW_LISTEN = ['personal', 'overhead', 'positionen', 'capex'];
  function rwAnsicht(liste, x) { return liste === 'positionen' ? x.block : liste; }
  function rwChip(x) { return x && x.richtwert ? ' <span class="chip rw" title="' + (x.richtwert === 'lagerplaner' ? 'Richtwert des Lagerplaners' : 'aus der Richtwerttabelle der Grobkalkulation') + '; vorläufig, vom Fachbereich zu bestätigen">Richtwert</span>' : ''; }
  function rwKnopf(liste, i) {
    var x = S.P[liste][i];
    return x && x.richtwert ? '<button type="button" class="btn klein" data-act="rw-ok" data-l="' + liste + '" data-i="' + i + '" title="Wert geprüft: Kennzeichen „Richtwert“ entfernen">Richtwert bestätigen</button>' : '';
  }
  function rwEintraege(P) {
    var z = [];
    RW_LISTEN.forEach(function (l) { (P[l] || []).forEach(function (x, i) { if (x && x.richtwert) z.push({ liste: l, i: i, x: x }); }); });
    return z;
  }
  // Anteil der Kosten aus Richtwerten; null ohne Richtwerte oder bei gesperrter Rechnung
  function rwAnteil(P, R) {
    if (!GR || !P || !rwEintraege(P).length) return null;
    return GR.anteil(P, R);
  }
  function rwVermerk(P, R) {
    var a = rwAnteil(P, R);
    return a ? (P.grob ? 'Grobkalkulation: ' : 'Richtwerte: ') + pct(a.anteil, 0) + ' der Kosten aus Richtwerten (vorläufig' + (P.grob ? ', Stand ' + GR.STAND : '') + ')' : '';
  }
  AKTIONEN['rw-ok'] = function (t) {
    var l = t.getAttribute('data-l'), i = +t.getAttribute('data-i'), x = S.P[l] && S.P[l][i];
    if (!x || !x.richtwert) return;
    aendere(function (P) { delete P[l][i].richtwert; }, 'Richtwert bestätigt: ' + (x.name || x.id));
  };
  AKTIONEN['rw-zeige'] = function (t) {
    var l = t.getAttribute('data-l'), x = S.P[l] && S.P[l][+t.getAttribute('data-i')];
    if (!x) return;
    var v = rwAnsicht(l, x); S.sel[v] = x.id; geheZu(v);
  };

  // Karte in „Projekt & Zeitraum“: Vermerk, Einträge aus Richtwerten, Richtwerttabelle mit Quelle
  function grobKarte() {
    var P = S.P, z = rwEintraege(P), R = ok() ? S.R : null;
    if (!GR || (!P.grob && !z.length)) return '';
    var a = R ? rwAnteil(P, R) : null, g = P.grob || {};
    var h = '<div class="card voll" id="grob-karte"><h3>Grobkalkulation</h3>';
    h += '<p>' + (z.length ? (a ? '<b>' + pct(a.anteil, 0) + ' der Kosten</b> stammen aus Richtwerten. ' : '') + 'Jeder Eintrag bleibt als „Richtwert“ gekennzeichnet, bis er bestätigt ist; Summary und Angebotsunterlage nennen den Anteil. Die Freigabestufe ändert sich dadurch nicht.'
      : 'Alle Einträge aus Richtwerten sind bestätigt.') + (g.stand ? ' Richtwerte Stand ' + esc(g.stand) + '.' : '') + (typeof g.feiertage === 'number' && (P.kalender || {}).feiertage === g.feiertage ? ' Kalender mit ' + zahl(g.feiertage, 0) + ' Feiertagen je Jahr als Richtwert (' + schritt('kalender') + ').' : '') + '</p>';
    if (z.length) {
      h += '<div class="tw"><table class="tb"><thead><tr><th>Eintrag</th><th>Richtwert</th><th class="z">Kosten Laufzeit</th><th><span class="sr-only">Aktion</span></th></tr></thead><tbody>' + z.map(function (o) {
        var r = R ? (R[o.liste] || []).filter(function (y) { return y.id === o.x.id; })[0] : null;
        var k = r ? R.jahre.reduce(function (s, j) { return s + ((r.kosten || {})[j] || 0); }, 0) : null;
        return '<tr><td class="name"><button type="button" class="btn-link" data-act="rw-zeige" data-l="' + o.liste + '" data-i="' + o.i + '" title="Eintrag öffnen">' + esc(o.x.name || o.x.id) + '</button></td><td>' + esc(rwName(o.x.richtwert)) + '</td><td class="z">' + euro(k) + '</td>' +
          '<td class="c">' + rwKnopf(o.liste, o.i) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    }
    return h + rwTabelle() + '</div>';
  }
  function rwName(k) {
    if (k === 'lagerplaner') return 'Lagerplaner: Kaufpreis bzw. Leasingrate je Fahrzeugtyp (Richtwert)';
    if (k === 'funktion.lager') return 'Leistungswerte Lager, Tarif Lohngruppe 4';
    if (k === 'funktion.stapler') return 'Leistungswerte Stapler, Tarif Lohngruppe 6';
    return GR && GR.WERTE[k] ? GR.WERTE[k].name : k;
  }
  function rwWert(z) {
    if (z.wert === null || z.wert === undefined) return '–';
    if (z.einheit === '%') return pct(z.wert, z.wert < 0.1 ? 2 : 1);
    if (z.einheit === '€' || z.einheit === '€/h') return euro(z.wert, z.wert < 100 ? 2 : 0) + (z.einheit === '€/h' ? '/h' : '');
    return zahl(z.wert, z.einheit === 'min' ? 2 : (z.wert % 1 ? 1 : 0)) + (z.einheit ? ' ' + esc(z.einheit) : '');
  }
  function rwTabelle() {
    return '<details class="rw"><summary>Richtwerttabelle (Stand ' + esc(GR.STAND) + ', ' + esc(GR.STATUS) + ')</summary><div class="tw"><table class="tb"><thead><tr><th>Richtwert</th><th class="z">Wert</th><th>Quelle</th></tr></thead><tbody>' +
      GR.tabelle().map(function (z) { return '<tr><td>' + esc(z.name) + '</td><td class="z">' + rwWert(z) + '</td><td>' + esc(z.quelle) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<p class="hinweis tt">Leistungswerte: Summe der Katalogzeiten eines Standardablaufs; Schritte je LKW, je Auftrag oder je Nachschub über die Annahmen auf die Einheit umgerechnet. Stunden = Menge × Minuten ÷ 60 ÷ (1 − Verteilzeit). Miete, Fläche und Mengen sind Eingaben.</p></details>';
  }

  // Eingabe im Schnellstart (Weg b). v: Projekt, Kunde, Zielmarge und Laufzeit aus dem ersten Dialog
  function grobDialog(v) {
    v = v || {};
    var feldZ = function (id, label, einheit, erkl, platz) {
      return '<div class="feld"><label for="' + id + '">' + label + '</label><span class="einheit"><input type="text" id="' + id + '" class="num" inputmode="decimal" autocomplete="off"' + (platz ? ' placeholder="' + esc(platz) + '"' : '') + '>' + (einheit ? '<span>' + einheit + '</span>' : '') + '</span>' + (erkl ? '<span class="erkl">' + erkl + '</span>' : '') + '</div>';
    };
    var html = '<div id="gk" class="ss"><p class="hinweis" style="margin:0">Leistungswerte, Tarife, indirektes Personal, Stapler und Sachkosten kommen aus der Richtwerttabelle (Stand ' + esc(GR.STAND) + ', vorläufig). Jeder erzeugte Eintrag trägt das Kennzeichen „Richtwert“ und bleibt änderbar.</p>' +
      '<div class="ss-weg"><b>Fläche und Schichten</b><div class="felder eng">' + feldZ('gk-flaeche', 'Fläche', 'm²') + feldZ('gk-miete', 'Miete je m² und Monat', '€', 'keine Vorgabe: Wert des Standorts', 'z. B. 6,50') + feldZ('gk-nk', 'Nebenkosten je m² und Monat', '€') +
      '<div class="feld"><label for="gk-schichten">Schichten Montag bis Freitag</label><select id="gk-schichten"><option value="1">1 Schicht (6–14 Uhr)</option><option value="2" selected>2 Schichten (6–22 Uhr)</option><option value="3">3 Schichten (rund um die Uhr)</option></select></div></div></div>' +
      '<div class="ss-weg"><b>Mengen je Jahr</b><span>Teiljahre anteilig; leer: Prozess entfällt.</span><div class="felder eng">' +
      GR.PROZESSE.map(function (p) { return feldZ('gk-m-' + p.id, esc(p.name), esc(p.einheit === 'Ladeeinheit' ? 'LE' : p.einheit === 'Pickposition' ? 'Pos.' : 'Stück'), zahl(GR.minuten(p).minuten, 2) + ' min je ' + esc(p.einheit)); }).join('') + '</div></div></div>';
    var antwort = frage('Grobkalkulation aus Fläche und Mengen', html, [{ wert: 'ok', text: 'Anlegen', prim: true }, { wert: 'zurueck', text: 'Zurück' }, { wert: null, text: 'Abbrechen' }]);
    $('#gk').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); $('#dlg button[value="0"]').click(); } });
    antwort.then(function (w) {
      if (w === 'zurueck') { schnellstart(v); return; }
      if (w !== 'ok') return;
      var t = function (id) { var el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; };
      var hin = [], zahlVon = function (id, name) {
        var s = t(id); if (!s) return undefined;
        var x = liesZahl(s, { menge: /^gk-m-/.test(id) }); if (istZahl(x) && x >= 0) return x;
        hin.push(name + ' „' + s + '“ nicht übernommen'); return undefined;
      };
      var e = { name: v.name, kunde: v.kunde, sop: v.sop, eop: v.eop, zielmarge: v.zielmarge, schichten: +t('gk-schichten') || 2, mengen: {},
        flaeche: zahlVon('gk-flaeche', 'Fläche'), miete: zahlVon('gk-miete', 'Miete'), nebenkosten: zahlVon('gk-nk', 'Nebenkosten') };
      GR.PROZESSE.forEach(function (p) { var m = zahlVon('gk-m-' + p.id, p.name); if (m) e.mengen[p.id] = m; });
      var G = GR.erzeuge(e);
      mappeLoesen(); lade(G.projekt, { titel: '' }, 'neu'); geheZu('projekt');
      var vm = rwVermerk(S.P, S.R);
      melde('Grobkalkulation angelegt' + (vm ? ': ' + vm.replace(/^Grobkalkulation: /, '') : '') + (hin.concat(v.hinweise || [], G.hinweise).length ? ' – ' + hin.concat(v.hinweise || [], G.hinweise).join(', ') : ''));
    });
  }
