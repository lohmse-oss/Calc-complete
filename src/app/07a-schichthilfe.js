  /* Hilfsrechnung Schichtplan (ENTSCHEIDUNGEN Abschnitt O): Ohne Prozesszeitentool ermittelt die Kalkulation Einsatzstunden und den
   * gewichteten Schichtzuschlag einer Funktion aus wenigen Schichten (von, bis, Tage, Köpfe). Gerechnet wird mit dem Rechenbaustein des
   * Prozesszeitentools (src/pzt/, src/schichthilfe.js): gleiche Besetzung, gleicher Zuschlag. Land, Region und Zuschlagswerk stehen im
   * Rahmen (Kalender, Lohn & Schicht). „In die Funktion übernehmen“ schreibt Bedarf aus Einsatzstunden, Stunden und Zuschläge je Jahr. */
  var SH = window.PZKALKSCHICHT || null;
  var SH_FEIERTAGE = [['ruhe', 'Ruhe (kein Einsatz)'], ['betrieb', 'Betrieb (Einsatz wie am Wochentag)']];

  function shErgebnis(P, f) {
    var k = P.kalender || {}, z = P.zeitraum || {};
    return SH.rechne(f.hilfsrechnung, { jahre: jahre(), land: k.land, region: k.region, zuschlagswerk: P.zuschlagswerk || null, von: z.sop, bis: z.eop });
  }
  // Stunden je Woche einer Schicht und Kopf (Anzeige in der Tabelle)
  function shWoche(s) {
    var v = SH.uhrzeit(s.von), b = SH.uhrzeit(s.bis), t = SH.tage(s.tage);
    if (v === null || b === null || !t) return null;
    return (b > v ? b - v : 24 - v + b) * t.length;
  }
  // Weicht die Funktion von einem übernommenen Schichtplan ab? (Stunden auf 1 h, Zuschlag auf 0,01 Prozentpunkte)
  function shAbweichung(P, f, e) {
    if (!f.hilfsrechnung || !f.hilfsrechnung.uebernommen || !e || e.fehler.length) return [];
    var aus = [];
    Object.keys(e.jahre).forEach(function (j) {
      var x = e.jahre[j], st = jw(f.stunden, +j, null), zs = jw(f.schichtzuschlag, +j, null);
      if (f.bedarf !== 'stunden' || typeof st !== 'number' || Math.abs(st - x.stunden) > 1) aus.push(j + ': Einsatzstunden');
      if (x.zuschlag !== null && (typeof zs !== 'number' || Math.abs(zs - x.zuschlag) > 1e-4)) aus.push(j + ': Schichtzuschlag');
    });
    return aus;
  }
  // „2028: Einsatzstunden“ … → „Einsatzstunden (2028–2030) und Schichtzuschlag (2028)“
  function shAbText(ab) {
    var je = {};
    ab.forEach(function (x) { var t = x.split(': '); (je[t[1]] = je[t[1]] || []).push(t[0]); });
    return Object.keys(je).map(function (k) { var j = je[k]; return k + ' (' + (j.length > 1 ? j[0] + '–' + j[j.length - 1] : j[0]) + ')'; }).join(' und ');
  }
  function hilfsrechnungBox(i) {
    var P = S.P, f = P.personal[i], hr = f.hilfsrechnung, b = ['personal', i, 'hilfsrechnung'], r = rVon('personal', f.id);
    if (!SH) return '';
    var h = '<details class="rw hilfsrechnung" id="sh-box"' + (hr || S.shOffen === f.id ? ' open' : '') + '><summary>Hilfsrechnung Schichtplan: Einsatzstunden und Schichtzuschlag</summary><div class="sh-inhalt">';
    var vorlagen = '<div class="aktionen">' + SH.VORLAGEN.map(function (v) { return '<button type="button" class="btn klein" data-act="sh-vorlage" data-i="' + i + '" data-v="' + v.id + '">' + esc(v.name) + '</button>'; }).join('') +
      '<button type="button" class="btn klein" data-act="sh-neu" data-i="' + i + '">+ Schicht</button></div>';
    if (!hr || !(hr.schichten || []).length) {
      return h + '<p class="hinweis">Ohne Prozesszeitentool: Schichten mit Beginn, Ende, Wochentagen und Köpfen eintragen. Die Hilfsrechnung ergibt die Einsatzstunden je Jahr (daraus die Brutto-FTE) ' +
        'und den gewichteten Schichtzuschlag nach Feiertagen und Zuschlagswerk aus „Kalender, Lohn &amp; Schicht“. Halbe Stunden gehen (06:00 bis 15:30). Ein Wochenraster mit Bedarf je Stunde gibt es im Prozesszeitentool.</p>' +
        vorlagen + '</div></details>';
    }
    var e = shErgebnis(P, f), js = jahre(), sum = 0;
    h += '<div class="tw"><table class="tb eng sh-tab"><thead><tr><th>Schicht</th><th>Beginn</th><th>Ende</th><th>Tage</th><th class="z">Köpfe</th><th class="z">h je Woche</th><th><span class="sr-only">Aktion</span></th></tr></thead><tbody>' +
      hr.schichten.map(function (s, k) {
        var w = shWoche(s), p = b.concat('schichten', k), n = 'Schicht ' + (k + 1);
        if (w !== null && typeof s.koepfe === 'number') sum += w * s.koepfe;
        return '<tr><td>' + eingabe(p.concat('name'), 'text', { klasse: 'zelle', label: n + ' Bezeichnung', platzhalter: n }) + '</td>' +
          '<td>' + eingabe(p.concat('von'), 'text', { klasse: 'zelle sh-zeit', label: n + ' Beginn', platzhalter: '06:00' }) + '</td>' +
          '<td>' + eingabe(p.concat('bis'), 'text', { klasse: 'zelle sh-zeit', label: n + ' Ende', platzhalter: '14:00' }) + '</td>' +
          '<td>' + eingabe(p.concat('tage'), 'text', { klasse: 'zelle sh-tage', label: n + ' Wochentage', platzhalter: 'Mo–Fr' }) + '</td>' +
          '<td class="z">' + eingabe(p.concat('koepfe'), 'zahl', { klasse: 'zelle', label: n + ' Köpfe', platzhalter: '0' }) + '</td>' +
          '<td class="z">' + (w === null ? '<span class="dim">–</span>' : zahl(w * (s.koepfe || 0), 1)) + '</td>' +
          '<td class="c"><button type="button" class="ib weg" data-act="sh-weg" data-i="' + i + '" data-k="' + k + '" aria-label="' + n + ' löschen" title="Schicht löschen">✕</button></td></tr>';
      }).join('') + '</tbody><tfoot><tr><td colspan="5">Personenstunden je Regelwoche</td><td class="z">' + zahl(sum, 1) + '</td><td></td></tr></tfoot></table></div>' +
      '<div class="felder eng" style="margin-top:8px">' + feld(b.concat('feiertage'), 'An Feiertagen', 'wahl', { werte: SH_FEIERTAGE, leer: false, erkl: 'Feiertage aus Land und Region im Rahmen' }) + '</div>' + vorlagen;
    if (e.fehler.length) return h + '<ul class="sh-meldung fehler">' + e.fehler.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div></details>';
    h += '<div class="tw"><table class="tb eng" id="sh-ergebnis"><thead><tr><th>Jahr</th><th class="z">Einsatzstunden</th><th class="z">≈ Brutto-FTE</th><th class="z">Schichtzuschlag</th><th class="z">davon steuerfrei</th></tr></thead><tbody>' +
      js.map(function (j) {
        var x = e.jahre[j], z = r && r.jahre[j], ps = z && z.prodStunden ? z.prodStunden : ok() && S.R.kalender[j] ? S.R.kalender[j].prodStunden : 0, m = ok() ? S.R.monate[j] : 12;
        var fte = ps > 0 && m > 0 ? x.stunden / (ps * m / 12) : null;
        return '<tr><td>' + j + (m < 12 ? ' <span class="dim">(' + zahl(m, 1) + ' Mon.)</span>' : '') + '</td><td class="z">' + zahl(x.stunden, 0) + '</td><td class="z">' + (fte === null ? '–' : zahl(fte, 2)) + '</td>' +
          '<td class="z">' + (x.zuschlag === null ? '–' : pct(x.zuschlag, 2)) + '</td><td class="z">' + (x.steuerfrei === null ? '–' : pct(x.steuerfrei, 2)) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    var ab = shAbweichung(P, f, e);
    h += (e.hinweise.length ? '<ul class="sh-meldung">' + e.hinweise.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
      '<p class="hinweis tt">Einsatzstunden = Köpfe × Schichtstunden an allen Betriebstagen zwischen Start und Ende' + (hr.feiertage === 'betrieb' ? '' : ', ohne Feiertage') +
      '. Brutto-FTE = Einsatzstunden ÷ produktive Stunden je Kopf. Schichtzuschlag = Zuschlagsstunden ÷ Einsatzstunden (nach Köpfen gewichtet), gerechnet wie im Prozesszeitentool.</p>' +
      (ab.length ? '<p class="hinweis warn" id="sh-abweichung">Schichtplan geändert oder Felder der Funktion von Hand überschrieben: ' + esc(shAbText(ab)) + ' weichen ab. Erneut übernehmen oder Schichtplan anpassen.</p>' : '') +
      '<div class="aktionen"><button type="button" class="btn' + (!hr.uebernommen || ab.length ? ' prim' : '') + '" data-act="sh-uebernehmen" data-i="' + i + '">In die Funktion übernehmen</button>' +
      '<button type="button" class="btn klein weg" data-act="sh-loeschen" data-i="' + i + '">Hilfsrechnung entfernen</button></div>';
    return h + '</div></details>';
  }
  function shRunde(v, d) { var f = Math.pow(10, d); return Math.round(v * f) / f; }
  AKTIONEN['sh-neu'] = function (t) {
    var i = +t.getAttribute('data-i'); S.shOffen = S.P.personal[i].id;
    aendere(function (P) {
      var hr = P.personal[i].hilfsrechnung = P.personal[i].hilfsrechnung || { schichten: [] };
      var l = hr.schichten[hr.schichten.length - 1];
      hr.schichten.push(l ? { name: '', von: l.bis, bis: '', tage: l.tage, koepfe: l.koepfe } : { name: 'Früh', von: '06:00', bis: '14:00', tage: 'Mo–Fr', koepfe: 1 });
    }, 'Schicht angelegt');
  };
  AKTIONEN['sh-vorlage'] = function (t) {
    var i = +t.getAttribute('data-i'), v = SH.VORLAGEN.filter(function (x) { return x.id === t.getAttribute('data-v'); })[0];
    if (!v) return;
    S.shOffen = S.P.personal[i].id;
    aendere(function (P) {
      var hr = P.personal[i].hilfsrechnung = P.personal[i].hilfsrechnung || {};
      hr.schichten = v.schichten.map(function (s) { return Object.assign({}, s); }); delete hr.uebernommen;
    }, 'Schichtplan „' + v.name + '“ eingesetzt');
  };
  AKTIONEN['sh-weg'] = function (t) {
    var i = +t.getAttribute('data-i'), k = +t.getAttribute('data-k');
    aendere(function (P) { var hr = P.personal[i].hilfsrechnung; hr.schichten.splice(k, 1); if (!hr.schichten.length) delete P.personal[i].hilfsrechnung; }, 'Schicht gelöscht');
  };
  AKTIONEN['sh-loeschen'] = function (t) {
    var i = +t.getAttribute('data-i');
    aendere(function (P) { delete P.personal[i].hilfsrechnung; }, 'Hilfsrechnung entfernt; Stunden und Zuschläge der Funktion bleiben');
  };
  AKTIONEN['sh-uebernehmen'] = function (t) {
    var i = +t.getAttribute('data-i'), f = S.P.personal[i], e = shErgebnis(S.P, f), js = Object.keys(e.jahre);
    if (e.fehler.length) { melde(e.fehler[0]); return; }
    var mitZ = js.length && e.jahre[js[0]].zuschlag !== null;
    aendere(function (P) {
      var g = P.personal[i], ue = function (feld) { if (g.abgleich && g.abgleich.werte && g.abgleich.werte[feld] !== undefined) { g.uebersteuert = g.uebersteuert || {}; g.uebersteuert[feld] = 'Hilfsrechnung Schichtplan'; } };
      g.bedarf = 'stunden'; g.stunden = {}; js.forEach(function (j) { g.stunden[j] = shRunde(e.jahre[j].stunden, 1); }); ue('stunden');
      if (mitZ) {
        g.schichtzuschlag = {}; js.forEach(function (j) { g.schichtzuschlag[j] = shRunde(e.jahre[j].zuschlag, 6); }); ue('schichtzuschlag');
        if (e.jahre[js[0]].steuerfrei !== null) { g.schichtzuschlagSteuerfrei = {}; js.forEach(function (j) { g.schichtzuschlagSteuerfrei[j] = shRunde(e.jahre[j].steuerfrei, 6); }); }
        else delete g.schichtzuschlagSteuerfrei;
        ue('schichtzuschlagSteuerfrei');
      }
      g.hilfsrechnung.uebernommen = true;
    }, 'Schichtplan in die Funktion übernommen');
    if (!mitZ) melde('Einsatzstunden übernommen. Ohne Zuschlagswerk bleibt der Schichtzuschlag der Funktion unverändert (Kalender, Lohn & Schicht)');
  };

  // ───── Rahmen: Land, Feiertage, Zuschlagswerk ─────
  function landKarte(P) {
    if (!SH) return '';
    var k = P.kalender || {}, land = String(k.land || '').toUpperCase(), reg = SH.regionen(land), rk = Object.keys(reg), zw = P.zuschlagswerk;
    var bekannt = SH.laender().map(function (l) { return l.id + ' ' + l.name; }).join(', ');
    var h = '<div class="card" id="land-karte"><h3>Land, Feiertage und Zuschlagswerk</h3><div class="felder eng">' +
      feld('kalender.land', 'Land', 'text', { platzhalter: 'z. B. DE', erkl: 'Länderkürzel. Feiertage hinterlegt für ' + bekannt + '; für andere Länder die Feiertage von Hand eintragen' }) +
      (rk.length ? feld('kalender.region', 'Region', 'wahl', { werte: rk.map(function (x) { return [x, reg[x]]; }), leer: 'ohne (nur landesweite Feiertage)' }) : '') + '</div>';
    var vor = feiertagVorschlag(P);
    if (vor) h += '<div class="aktionen" style="margin-top:8px"><button type="button" class="btn klein prim" data-act="kal-pzt" title="Setzt Land, Region und die Feiertage je Jahr wie in der Planung">' + esc(vor.text) + ' aus dem Prozesszeitentool übernehmen</button></div>';
    if (land && SH.hatFeiertage(land) && jahre().length) {
      var js = jahre(), n = js.map(function (j) { return SH.feiertageWerktage(land, k.region, j); });
      h += '<div class="aktionen" style="margin-top:8px"><button type="button" class="btn klein" data-act="kal-feiertage">Feiertage aus Land und Region übernehmen</button><span class="dim">' +
        js.map(function (j, x) { return j + ': ' + n[x]; }).join(' · ') + ' Tage Mo–Fr</span></div>';
    }
    h += '<h3 style="margin-top:14px">Zuschlagswerk</h3>';
    if (!zw) {
      var V = SH.zuschlagswerke();
      return h + '<p class="hinweis">Kein Zuschlagswerk gewählt: Die Hilfsrechnung Schichtplan rechnet dann keinen Schichtzuschlag. Ein Tarifwerk gilt nie von selbst, auch nicht für Deutschland.</p><div class="aktionen">' +
        Object.keys(V).map(function (id) { return '<button type="button" class="btn klein" data-act="zw-vorlage" data-v="' + esc(id) + '">Vorlage übernehmen: ' + esc(V[id].name) + '</button>'; }).join('') +
        '<button type="button" class="btn klein" data-act="zw-neu">+ eigenes Zuschlagswerk</button></div></div>';
    }
    h += '<div class="felder eng">' + feld('zuschlagswerk.name', 'Bezeichnung', 'text', { breit: true }) + feld('zuschlagswerk.land', 'Land des Tarifwerks', 'text', { platzhalter: land || 'DE', erkl: 'der steuerfreie Teil nach § 3b EStG nur für DE' }) +
      feld('zuschlagswerk.nachtVon', 'Nacht von', 'zahl', { einheit: 'Uhr', platzhalter: '22' }) + feld('zuschlagswerk.nachtBis', 'Nacht bis', 'zahl', { einheit: 'Uhr', platzhalter: '6' }) +
      ['nacht', 'samstag', 'sonntag', 'feiertag'].map(function (x) { return feld('zuschlagswerk.saetze.' + x, { nacht: 'Nacht', samstag: 'Samstag', sonntag: 'Sonntag', feiertag: 'Feiertag' }[x], 'pct', { platzhalter: '0' }); }).join('') +
      feld('zuschlagswerk.kumulieren', 'Nacht und Tagesart', 'wahl', { werte: [['hoechster', 'höchster Satz'], ['summe', 'Summe']], leer: false }) + '</div>' +
      ((zw.sonder || []).length ? '<table class="tb eng" style="margin-top:8px"><thead><tr><th>Sondertag</th><th>Datum</th><th class="z">Satz</th></tr></thead><tbody>' + zw.sonder.map(function (x, n) {
        return '<tr><td>' + esc(x.name || '') + '</td><td>' + esc((x.f || []).slice().reverse().join('.')) + '.</td><td class="z">' + eingabe(['zuschlagswerk', 'sonder', n, 'satz'], 'pct', { klasse: 'zelle', label: 'Satz ' + (x.name || 'Sondertag') }) + '</td></tr>';
      }).join('') + '</tbody></table>' : '') +
      (zw.quelle ? '<p class="hinweis">' + esc(zw.quelle) + '</p>' : '') +
      '<div class="aktionen"><button type="button" class="btn klein weg" data-act="zw-weg">Zuschlagswerk entfernen</button></div></div>';
    return h;
  }
  AKTIONEN['kal-feiertage'] = function () {
    var k = S.P.kalender || {}, js = jahre();
    aendere(function (P) {
      var o = {}; js.forEach(function (j) { o[j] = SH.feiertageWerktage(k.land, k.region, j); });
      P.kalender = P.kalender || {}; P.kalender.feiertage = o;
    }, 'Feiertage aus ' + k.land + (k.region ? '-' + k.region : '') + ' übernommen');
  };
  AKTIONEN['zw-vorlage'] = function (t) {
    var V = SH.zuschlagswerke()[t.getAttribute('data-v')];
    if (!V) return;
    aendere(function (P) { P.zuschlagswerk = JSON.parse(JSON.stringify(V)); }, 'Zuschlagswerk „' + V.name + '“ übernommen; Sätze vor dem Einsatz prüfen');
  };
  AKTIONEN['zw-neu'] = function () {
    aendere(function (P) {
      P.zuschlagswerk = { name: 'Eigenes Zuschlagswerk', land: String((P.kalender || {}).land || '').toUpperCase() || undefined, nachtVon: 22, nachtBis: 6, kumulieren: 'hoechster', saetze: { nacht: 0, samstag: 0, sonntag: 0, feiertag: 0 } };
      if (!P.zuschlagswerk.land) delete P.zuschlagswerk.land;
    }, 'Zuschlagswerk angelegt');
  };
  AKTIONEN['zw-weg'] = function () { aendere(function (P) { delete P.zuschlagswerk; }, 'Zuschlagswerk entfernt'); };
