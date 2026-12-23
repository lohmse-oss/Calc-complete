  /* Kostenpositionen als Liste mit Detailbereich (Personal, Overhead, Investitionen, Monatspositionen, Implementierung). */
  function jahrSicht() { var js = jahre(); return S.jahr === 'lz' ? js[0] : +S.jahr; }
  function kostenText(x) { if (!x) return '–'; return euro(S.jahr === 'lz' ? summe(jahre().map(function (j) { return x.kosten[j]; })) : x.kosten[+S.jahr]); }
  function kostenKopf() { return 'Kosten ' + (S.jahr === 'lz' ? 'Laufzeit' : S.jahr); }
  function rVon(liste, id) { return ok() ? (S.R[liste] || []).filter(function (x) { return x.id === id; })[0] : null; }
  function summeKosten(xs) { return S.jahr === 'lz' ? summe(xs.map(function (x) { return summe(jahre().map(function (j) { return x.kosten[j]; })); })) : summe(xs.map(function (x) { return x.kosten[+S.jahr]; })); }
  function detailKopf(name, view, wegAct, i, extra) {
    return '<div class="card-kopf"><h3>' + esc(name) + ' · Detail</h3><div class="aktionen">' + (extra || '') +
      '<button type="button" class="btn klein weg" data-act="' + wegAct + '" data-i="' + i + '">Löschen</button><button type="button" class="ib" data-act="zu" data-view="' + view + '" aria-label="Detail schließen">✕</button></div></div>';
  }
  function loeschen(liste, i, view, text) {
    var x = S.P[liste][i];
    aendere(function (P) { entferneKostenposition(P, x.id); P[liste].splice(i, 1); if (!P[liste].length) delete P[liste]; }, text + ' ' + (x.name || x.id) + ' gelöscht');
    S.sel[view] = undefined;
  }

  // ───── Personal direkt ─────
  ANSICHTEN.personal = function () {
    var P = S.P, liste = P.personal || [], sel = S.sel.personal, jv = jahrSicht(), sm = {};
    (P.schichtmodelle || []).forEach(function (m) { sm[m.id] = m.name || m.id; });
    var h = ansichtKopf(REG_BY.personal, 'Funktionen mit Schichtmodell, Lohnkette und Kosten je Jahr.',
      rasterSchalter('personal') + '<button type="button" class="btn" data-act="pers-neu" data-h="fremd">+ Fremdpersonal</button><button type="button" class="btn" data-act="pers-neu">+ Funktion</button>');
    if (rasterAn('personal')) return h + rasterKarte('personal');
    h += '<div class="card"><div class="tw"><table class="tb"><thead><tr><th>Funktion</th><th>LG / Dienstleister</th><th>Schicht</th><th class="z">FTE netto ' + (jv || '') + '</th><th class="z">Brutto ' + (jv || '') + '</th><th class="z">€/h ' + (jv || '') + '</th><th class="z">' + kostenKopf() + '</th><th class="hk">Herkunft</th>' + ZK_KOPF + '</tr></thead><tbody>';
    var lgWerte = Object.keys((P.lohn || {}).tarif || {}).map(function (lg) { return [lg, 'LG ' + lg]; });
    liste.forEach(function (f, i) {
      var r = rVon('personal', f.id), z = r && r.jahre[jv], fremd = f.herkunft === 'fremd';
      var nettoWechsel = f.fteNetto && typeof f.fteNetto === 'object' && Object.keys(f.fteNetto).length > 1;
      h += wahlZeile('personal', f.id, sel, '<td class="name">' + esc(f.name || f.id) + satzChip(f) + hkEng(f) + '<span class="sub">' + (fremd ? 'Fremdpersonal' : 'Eigenpersonal · ' + TEXTE.bedarfKurz[r ? r.bedarf : K.bedarfVon(f)]) + '</span></td>' +
        '<td>' + (fremd ? esc(f.dienstleister || '–') : lgWerte.length ? eingabe(['personal', i, 'lg'], 'wahl', { werte: lgWerte, leer: 'wählen', nach: 'lgZahl', klasse: 'zelle', label: 'Lohngruppe ' + (f.name || f.id) }) : 'LG ' + esc(f.lg === undefined ? '–' : f.lg)) + '</td><td>' + esc(sm[f.schichtmodell] || '–') + '</td>' +
        '<td class="z">' + (z ? (fremd ? zahl(z.stunden, 0) + ' h' : zahl(z.fteNetto, 2)) : '–') + (nettoWechsel ? '<span class="sub">' + esc(verlaufKurz(f.fteNetto, 'zahl')) + '</span>' : '') + '</td>' +
        '<td class="z">' + (z && !fremd ? zahl(z.fteBrutto, 2) : '–') + '</td><td class="z">' + (r ? euro(r.stundensatz[jv], 2) : '–') + '</td><td class="z">' + kostenText(r) + '</td><td class="hk">' + herkunftKnopf('personal', f) + '</td>');
    });
    if (!liste.length) h += '<tr><td colspan="9" class="leer-text">Noch keine Funktion. Mit Planung kommen Funktionen und FTE aus dem Prozesszeitentool.</td></tr>';
    var R = ok() ? S.R : null;
    h += '</tbody>' + (R && liste.length ? '<tfoot><tr><td colspan="3">Summe</td><td class="z">' + zahl(summe(R.personal.map(function (r) { return r.jahre[jv] && r.jahre[jv].fteNetto; })), 2) + '</td><td class="z">' +
      zahl(summe(R.personal.map(function (r) { return r.jahre[jv] && r.jahre[jv].fteBrutto; })), 2) + '</td><td></td><td class="z">' + euro(summeKosten(R.personal)) + '</td><td colspan="2"></td></tr></tfoot>' : '') + '</table></div>' +
      '<p class="hinweis tt" data-an="LG / Dienstleister">LG = Lohngruppe. Der Bedarf je Funktion kommt aus dem Prozesszeitentool, aus Brutto-FTE (Köpfe), aus FTE netto mit Bruttofaktor oder aus Einsatzstunden; „wie Vorjahr“ ist der Standard. Zeile wählen für Bedarf, Lohnkette und Rechenweg; das Jahr wählt die Kopfzeile.</p></div>';
    if (zeige('saison')) h += spitzenKarte(P, R);
    var i = liste.findIndex(function (f) { return f.id === sel; });
    if (i >= 0) h += persDetail(i);
    return h;
  };
  // Saisonspitzen (K2, ENTSCHEIDUNGEN Nr. 32): Abdeckung je Lohngruppe, Spitzen-FTE und Mehrkosten
  // Pause im Rechenweg (Nr. 58): Pausenstunden der Funktion aus dem Prozesszeitentool und ihre Behandlung in der Kalkulation
  function pauseText(f, z, j) {
    var hP = f.pausenStunden && istZahl(f.pausenStunden[j]) ? f.pausenStunden[j] : 0, hA = f.stunden && istZahl(f.stunden[j]) ? f.stunden[j] : 0;
    if (!(hP > 0)) return '';
    if (!z.pausenQuote) return '; Pause unbezahlt: ' + zahl(hP, 0) + ' h Pause liegen außerhalb der Einsatzstunden';
    return '; Pause bezahlt' + ((S.P.lohn || {}).pause === 'bezahltOhneZuschlag' ? ' ohne Schichtzuschlag' : ' mit Schichtzuschlag') + ': ' + zahl(hP, 0) + ' h Pause ÷ ' + zahl(hA, 0) + ' h Arbeit = ' + pct(z.pausenQuote, 2) + ' je Arbeitsstunde';
  }
  // Einsatzstunden nach Zeitart im Rechenweg (Nr. 67): größte zuerst, wie das Prozesszeitentool sie geplant hat
  var ZEITART_TEXT = { werktag: 'Werktag', werktagNacht: 'Werktag Nacht', samstag: 'Samstag', samstagNacht: 'Samstag Nacht', sonntag: 'Sonntag', sonntagNacht: 'Sonntag Nacht', feiertag: 'Feiertag', feiertagNacht: 'Feiertag Nacht' };
  function zeitartenText(f, j) {
    var a = f.zeitarten && f.zeitarten[j]; if (!a) return '';
    var s = Object.keys(a).reduce(function (x, k) { return x + a[k]; }, 0); if (!f.stunden || !(Math.abs(s - f.stunden[j]) <= 0.001 * Math.max(1, s))) return '';   // Stunden von Hand geändert: Die Aufteilung gilt nicht mehr
    return '<br><span data-zeitarten>Stunden je Zeitart: ' + Object.keys(ZEITART_TEXT).filter(function (k) { return a[k] > 0; }).sort(function (x, y) { return a[y] - a[x]; })
      .map(function (k) { return ZEITART_TEXT[k] + ' <code>' + zahl(a[k], 0) + ' h</code>'; }).join(' · ') + '</span>';
  }
  function pauseKosten(z) { return z.pausenQuote ? ' × <code>(1 + ' + pct(z.pausenQuote, 2) + ')</code> bezahlte Pause' : ''; }
  function spitzenKarte(P, R) {
    var eigen = (P.personal || []).filter(function (f) { return f.herkunft !== 'fremd'; });
    if (!eigen.length) return '';
    var h = '<div class="card" id="spitze-karte"><h3>Saisonspitzen' + lightMarke('saison') + '</h3>';
    if (!(P.preise || []).some(function (p) { return Array.isArray(p.saison); })) {
      return h + '<p class="hinweis tt">Ohne Saisonprofil rechnet die Kalkulation mit dem Jahresmittel. Ein Profil am Preisbaustein ergibt Spitzen-FTE und ihre Kosten.</p>' +
        '<button type="button" class="btn klein" data-go="preise">Zu den Preisbausteinen</button></div>';
    }
    var SpR = R && R.spitze, lgs = [];
    eigen.forEach(function (f) { var lg = f.lg === undefined || f.lg === null ? '' : String(f.lg); if (lgs.indexOf(lg) < 0) lgs.push(lg); });
    h += '<div class="felder eng">' + feld('spitze.art', 'Abdeckung (Vorgabe)', 'wahl', { werte: werteVon(TEXTE.spitze, K.SPITZE_ARTEN), leer: TEXTE.spitze[K.SPITZE_VORGABE.art], erkl: 'für alle Lohngruppen, je Lohngruppe änderbar' }) +
      feld('spitze.stundensatz', 'Stundensatz Fremdpersonal', 'euro', { einheit: '€/h', dez: 2, erkl: 'steigt wie der Tarif der Lohngruppe' }) +
      feld('spitze.zuschlag', 'Überstundenzuschlag', 'pct', { platzhalter: zahl(K.SPITZE_VORGABE.zuschlag * 100, 0), erkl: 'vom Grundlohn' }) +
      spitzePztFeld(eigen) + '</div>';
    h += '<div class="tw" style="margin-top:10px"><table class="tb spitze"><thead><tr><th>LG</th><th>Funktionen</th><th>Abdeckung</th><th class="z">Satz</th><th class="z">Spitzen-FTE</th><th class="z">über Besetzung</th><th class="z">Mehrkosten Laufzeit</th></tr></thead><tbody>' +
      lgs.map(function (lg) {
        var b = ['spitze', 'lohngruppen', lg], je = SpR ? SpR.je.filter(function (e) { return String(e.lg === undefined || e.lg === null ? '' : e.lg) === lg; }) : [];
        var r = je[0] && je[0].regel, fte = summe(je.map(function (e) { return e.spitzeFte; })), q = Math.max.apply(null, [0].concat(je.map(function (e) { return e.quote; }))), k = summe(je.map(function (e) { return e.kosten; }));
        var namen = eigen.filter(function (f) { return String(f.lg === undefined || f.lg === null ? '' : f.lg) === lg; }).map(function (f) { return esc(f.name || f.id); }).join(', ');
        var art = r ? r.art : K.SPITZE_VORGABE.art, lbl = 'LG ' + (lg || '–');
        return '<tr><td class="name nw">' + esc(lbl) + '</td><td>' + namen + '</td>' +
          '<td>' + (lg ? eingabe(b.concat('art'), 'wahl', { klasse: 'zelle', werte: werteVon(TEXTE.spitze, K.SPITZE_ARTEN), leer: 'wie Vorgabe', label: 'Abdeckung ' + lbl }) : esc(TEXTE.spitze[art])) + '</td>' +
          '<td class="z">' + (lg && art === 'fremd' ? eingabe(b.concat('stundensatz'), 'euro', { klasse: 'zelle', dez: 2, label: 'Stundensatz ' + lbl, platzhalter: typeof (P.spitze || {}).stundensatz === 'number' ? zahl(P.spitze.stundensatz, 2) : 'fehlt' }) :
            lg && art === 'ueberstunden' ? eingabe(b.concat('zuschlag'), 'pct', { klasse: 'zelle', label: 'Überstundenzuschlag ' + lbl, platzhalter: zahl(((P.spitze || {}).zuschlag !== undefined ? P.spitze.zuschlag : K.SPITZE_VORGABE.zuschlag) * 100, 0) }) : '–') + '</td>' +
          '<td class="z">' + (SpR ? zahl(fte, 2) : '–') + '</td><td class="z">' + (SpR ? '+' + pct(q, 1) : '–') + '</td><td class="z">' + (SpR ? euro(k) : '–') + '</td></tr>';
      }).join('') + '</tbody>' + (SpR ? '<tfoot><tr><td colspan="6">Summe</td><td class="z">' + euro(SpR.kostenSumme) + '</td></tr></tfoot>' : '') + '</table></div>' +
      '<p class="hinweis tt">Die Besetzung bleibt der Jahreswert. Der Bedarf darüber (Saison, mit Anlauf je Monat) wird nach der Regel abgedeckt; die Kosten stehen bei der Funktion. Spitzen-FTE im stärksten Monat.</p></div>';
    return h;
  }
  function persDetail(i) {
    var P = S.P, f = P.personal[i], b = ['personal', i], r = rVon('personal', f.id), js = jahre(), jv = jahrSicht(), fremd = f.herkunft === 'fremd';
    var lgs = Object.keys((P.lohn || {}).tarif || {}).map(function (lg) { return [lg, 'LG ' + lg]; });
    var h = '<div class="card detail">' + detailKopf(f.name || f.id, 'personal', 'pers-weg', i, rwKnopf('personal', i) + herkunftChip(f));
    h += '<div class="felder">' + feld(b.concat('name'), 'Funktion', 'text') + feld(b.concat('herkunft'), 'Herkunft', 'wahl', { werte: werteVon(TEXTE.herkunft, K.HERKUNFT), leer: false }) +
      feld(b.concat('schichtmodell'), 'Schichtmodell', 'wahl', { werte: (P.schichtmodelle || []).map(function (m) { return [m.id, m.name || m.id]; }), leer: 'keins' });
    var modus = r && r.bedarf ? r.bedarf : K.bedarfVon(f);
    if (!fremd) h += feld(b.concat('lg'), 'Lohngruppe', 'wahl', { werte: lgs, leer: 'wählen', nach: 'lgZahl' }) + feld(b.concat('zulage'), 'Zulage je Stunde', 'euro', { einheit: '€/h', dez: 2, erkl: 'Betrag auf den Tarif der Lohngruppe; steigt mit der Lohnsteigerung' }) +
      feld(b.concat('bedarf'), 'Bedarf aus', 'wahl', { werte: werteVon(TEXTE.bedarf, K.BEDARF.filter(function (k) { return k !== 'pzt' || f.pzt; })), leer: 'aus den Werten (' + TEXTE.bedarfKurz[K.bedarfVon(Object.assign({}, f, { bedarf: undefined }))] + ')',
        erkl: 'woher die Brutto-FTE kommen; ein Weg je Funktion' });
    else h += feld(b.concat('dienstleister'), 'Dienstleister', 'text') + feld(b.concat('zuschlag'), 'Zuschlag auf den Stundensatz', 'pct', { erkl: 'Steuerung, Overhead des Dienstleisters' });
    h += (zeige('lose') ? feld(b.concat('los'), 'Los oder Bereich', 'text') : '') + '</div><div class="felder" style="margin-top:10px">';
    if (fremd) h += verlauf(b.concat('stundensatz'), 'Stundensatz des Dienstleisters', 'euro', { einheit: '€/h', dez: 2 }) + verlauf(b.concat('steigerung'), 'Steigerung des Stundensatzes', 'pct') +
      verlauf(b.concat('stunden'), 'Einsatzstunden je Jahr', 'zahl', { einheit: 'h', erkl: 'aus der Abdeckungsrechnung; leer: aus FTE geschätzt' });
    if (fremd) h += verlauf(b.concat('fteNetto'), 'FTE netto je Tag', 'zahl') + verlauf(b.concat('fteBrutto'), 'Brutto-FTE', 'zahl', { erkl: 'nur ohne Einsatzstunden: Stunden aus FTE geschätzt' });
    else if (modus === 'pzt') h += verlauf(b.concat('fteBrutto'), 'Brutto-FTE (Abdeckungsrechnung)', 'zahl', { erkl: 'aus dem Prozesszeitentool' }) + verlauf(b.concat('fteNetto'), 'FTE netto je Tag', 'zahl', { erkl: 'aus dem Prozesszeitentool' });
    else if (modus === 'brutto') h += verlauf(b.concat('fteBrutto'), 'Brutto-FTE (Köpfe)', 'zahl', { erkl: 'Köpfe auf der Gehaltsliste, inklusive Ersatz für Urlaub und Krankheit' }) +
      verlauf(b.concat('fteNetto'), 'FTE netto je Tag (Gegenprobe)', 'zahl', { erkl: 'optional: besetzte Plätze je Tag; zeigt den Bruttofaktor' });
    else if (modus === 'stunden') h += verlauf(b.concat('stunden'), 'Einsatzstunden je Jahr', 'zahl', { einheit: 'h', erkl: 'Brutto-FTE = Stunden ÷ produktive Stunden je Kopf' });
    else h += verlauf(b.concat('fteNetto'), 'FTE netto je Tag', 'zahl', { erkl: 'besetzte Plätze je Tag; Brutto mit dem Bruttofaktor aus ' + (f.schichtmodell ? 'Schichtmodell und Kalender' : 'Kunden-Arbeitstagen und Kalender') });
    if (!fremd) h += verlauf(b.concat('schichtzuschlag'), 'Gewichteter Schichtzuschlag', 'pct', { erkl: 'aus der Hilfsrechnung Schichtplan, dem Prozesszeitentool oder von Hand; leer: aus dem Schichtmodell' }) +
      verlauf(b.concat('schichtzuschlagSteuerfrei'), 'davon steuerfrei (§ 3b EStG)', 'pct', { erkl: 'aus dem Prozesszeitentool; leer: aus dem Schichtmodell' });
    h += '</div>' + (!fremd ? hilfsrechnungBox(i) : '') + (!fremd && modus === 'pzt' ? arbeitszeitBox(f, r, jv) : '') + abgleichBox('personal', i) + zuschlagBox('personal', i);
    if (r) {
      h += '<h3 style="margin-top:14px">Verlauf</h3><div class="kacheln">' + js.map(function (j) {
        var z = r.jahre[j];
        return kachel(j + (S.R.monate[j] < 12 ? ' (' + zahl(S.R.monate[j], 1) + ' Mon.)' : ''), euro(z.kosten), fremd ? zahl(z.stunden, 0) + ' h × ' + euro(r.stundensatz[j], 2) + '/h' : zahl(z.fteNetto, 2) + ' netto · ' + zahl(z.fteBrutto, 2) + ' brutto', j === jv);
      }).join('') + '</div>';
      var z = r.jahre[jv], kal = S.R.kalender[jv];
      if (!fremd && z) {
        h += '<h3 style="margin-top:14px">Lohnkette ' + jv + ' in €/h</h3><div class="kette">' +
          glied('Grundlohn', euro(z.grundlohn, 2)) + glied('Soziallöhne', '+ ' + euro(z.sozialloehne, 2)) + glied('Prämien', '+ ' + euro(z.praemien, 2)) + glied('Schichtzuschlag', '+ ' + euro(z.schichtzuschlag, 2)) +
          glied('Produktivlohn', '= ' + euro(z.produktivlohn, 2), true) + glied('SV-AG und LNGK', '+ ' + euro(z.agLohnStunde - z.produktivlohn + z.svErsparnis, 2)) +
          (z.svErsparnis ? glied('SV-frei (§ 3b)', '− ' + euro(z.svErsparnis, 2)) : '') + glied('AG-Lohn', '= ' + euro(z.agLohnStunde, 2), true) + '</div>';
        var bf = r.bedarf === 'pzt' ? 'Brutto-FTE aus dem Prozesszeitentool (Abdeckungsrechnung)' + (z.kalender === 'prozesszeitentool' ? '; produktive Stunden und bezahlte Abwesenheit je Kopf ebenfalls von dort' : '; produktive Stunden aus dem Kalender der Kalkulation (Übergabe ohne Arbeitszeit)')
          : r.bedarf === 'brutto' ? 'Brutto-FTE von Hand' + (z.bruttofaktor !== null ? '; Gegenprobe: ' + zahl(z.fteBrutto, 2) + ' ÷ ' + zahl(z.fteNetto, 2) + ' FTE netto − 1 = Bruttofaktor ' + pct(z.bruttofaktor) + (z.bruttofaktorErwartet !== null ? ', aus Schichtmodell und Kalender ' + pct(z.bruttofaktorErwartet) : '') : '')
          : r.bedarf === 'stunden' ? 'Brutto-FTE aus Einsatzstunden: Stunden ÷ (produktive Stunden × Monate/12)' + pauseText(f, z, jv)
          : z.bruttofaktor !== null ? 'Brutto-FTE = FTE netto × (1 + Bruttofaktor ' + zahl(z.bruttofaktor, 3) + '); Bruttofaktor = Leistungsstunden je Platz ' + (f.schichtmodell ? 'aus dem Schichtmodell' : '(Kunden-Arbeitstage × Stunden je Tag)') + ' ÷ produktive Stunden − 1' : '';
        h += '<details class="rw" open><summary>Rechenweg ' + jv + '</summary><div class="rechenweg">' +
          ((S.P.lohn || {}).abwesenheitBasis === 'grundlohn' ? 'Soziallöhne = Grundlohn' : 'Soziallöhne = (Grundlohn + Schichtzuschlag + Prämien)') + ' × Quote bezahlte Abwesenheit ' + pct(z.quoteAbwesenheit) + '<br>' +
          (z.svErsparnis ? 'Keine Sozialversicherung auf den steuerfreien Zuschlag: ' + pct(z.steuerfrei, 2) + ' × ' + (z.grundlohn > K.SV_GRENZE_STUNDE ? 'Grenze ' + euro(K.SV_GRENZE_STUNDE, 2) : 'Grundlohn ' + euro(z.grundlohn, 2)) + ' = <code>' + euro(z.svFrei, 2) + '/h</code> beitragsfrei, spart <code>' + euro(z.svErsparnis, 2) + '/h</code> (SV-Satz ohne Unfallversicherung)<br>' : '') +
          'Kosten ' + jv + ' = AG-Lohn <code>' + euro(z.agLohnStunde, 2) + '/h</code> × produktive Stunden <code>' + zahl(z.prodStunden, 0) + ' h</code> × Brutto-FTE <code>' + zahl(z.fteBrutto, 2) + '</code> × <code>' + zahl(S.R.monate[jv], 1) + '/12</code> Monate' + pauseKosten(z) + ' = <b>' + euro(z.kosten) + '</b><br>' +
          esc(bf) + zeitartenText(f, jv) + (z.spitze && z.spitze.kosten ? '<br>Spitze ' + jv + ': <code>' + zahl(z.spitze.fteMonate, 2) + '</code> FTE-Monate über der Besetzung (stärkster Monat +' + pct(z.spitze.quote, 1) + ') = <code>' + zahl(z.spitze.stunden, 0) + ' h</code>, ' +
            esc(TEXTE.spitze[(S.R.spitze.je.filter(function (e) { return e.id === f.id; })[0] || {}).art] || '') + ' = <b>' + euro(z.spitze.kosten) + '</b> (in den Kosten enthalten)' : '') + '</div></details>';
      } else if (fremd && z) {
        h += '<details class="rw" open><summary>Rechenweg ' + jv + '</summary><div class="rechenweg">Kosten ' + jv + ' = Stundensatz <code>' + euro(z.stundensatz, 2) + '</code> × (1 + Zuschlag <code>' + pct(z.zuschlag) + '</code>) × Einsatzstunden <code>' + zahl(z.stunden, 0) + ' h</code> = <b>' + euro(z.kosten) + '</b>' +
          (r.quelleStunden === 'fte' ? '<br>Einsatzstunden aus FTE × produktive Stunden geschätzt; mit Planung kommen die Abdeckungsstunden aus dem Prozesszeitentool.' : '') + '</div></details>';
      }
    }
    return h + '</div>';
  }
  // Arbeitszeit und Ausfall je Kopf aus dem Prozesszeitentool (Abschnitt N): fest übernommen, nur lesbar
  function arbeitszeitBox(f, r, jv) {
    var a = f.arbeitszeit && f.arbeitszeit[jv], z = r && r.jahre[jv];
    if (!a) return '<div class="abgleich hinweis-box" id="az-box"><b>Arbeitszeit je Kopf</b><p class="hinweis">Die Übergabe enthält keine Arbeitszeit (ältere Datei). Produktive Stunden und bezahlte Abwesenheit kommen aus dem Kalender der Kalkulation; die Übergabe im Prozesszeitentool neu speichern und laden.</p></div>';
    var t = [['Urlaub', a.urlaub], ['Krankheit', a.krank], ['Schulung', a.schulung], ['Freistellung', a.freistellung], ['Feiertage', a.feiertage]].filter(function (x) { return x[1] > 0; }).map(function (x) { return x[0] + ' ' + zahl(x[1], 1); }).join(' · ');
    return '<div class="abgleich" id="az-box"><b>Arbeitszeit je Kopf ' + jv + ' · aus dem Prozesszeitentool</b><div class="felder eng">' +
      anzeige('Sollstunden', zahl(a.soll, 0) + ' h', { erkl: zahl(a.stundenTag, 2) + ' h je Tag, ' + zahl(a.tageWoche, 0) + ' Tage je Woche' }) +
      anzeige('Ausfall', (t || 'keine Tage') + (a.pauschal > 0 ? ' · pauschal ' + pct(a.pauschal) : ''), { erkl: 'Tage je Kopf und Jahr' }) +
      anzeige('Produktive Stunden', zahl(a.anwesenheit, 0) + ' h', { erkl: z ? 'bezahlte Abwesenheit ' + pct(z.quoteAbwesenheit) : '' }) + '</div>' +
      '<p class="hinweis">Fest übernommen: Der Kalender der Kalkulation gilt für diese Funktion nicht. Ändern im Prozesszeitentool (Tarif der Abdeckung oder Stammdaten › Ausfall).</p></div>';
  }
  function glied(l, v, sum) { return '<div class="gl' + (sum ? ' sum' : '') + '"><div class="kl">' + esc(l) + '</div><div class="kv">' + v + '</div></div>'; }
  // Lohngruppen sind im Tarif Texte; die Funktion speichert sie als Zahl, wenn sie wie eine aussehen (wie die Übernahme)
  NACH_AENDERUNG.lgZahl = function (P, p, v) { if (typeof v === 'string' && /^\d+$/.test(v)) setze(P, p, +v); };
  AKTIONEN['pers-neu'] = function (t) {
    var fremd = t.getAttribute('data-h') === 'fremd', id = neueId(fremd ? 'fp' : 'p');
    aendere(function (P) {
      var lg = Object.keys((P.lohn || {}).tarif || {})[0], sm = (P.schichtmodelle || [])[0];
      var f = fremd ? { id: id, name: 'Fremdpersonal (neu)', herkunft: 'fremd', stundensatz: 30, fteNetto: 1 } : { id: id, name: 'Neue Funktion', bedarf: 'brutto', fteBrutto: 1 };
      if (!fremd && lg !== undefined) f.lg = /^\d+$/.test(lg) ? +lg : lg;
      if (sm) f.schichtmodell = sm.id;
      (P.personal = P.personal || []).push(f);
    }, fremd ? 'Fremdpersonal angelegt' : 'Funktion angelegt');
    S.sel.personal = id; S.fokusNach = 'personal.' + (S.P.personal.length - 1) + '.name'; zeichne();
  };
  AKTIONEN['pers-weg'] = function (t) { loeschen('personal', +t.getAttribute('data-i'), 'personal', 'Funktion'); };

  // ───── Overhead ─────
  ANSICHTEN.overhead = function () {
    var P = S.P, liste = P.overhead || [], sel = S.sel.overhead, jv = jahrSicht(), R = ok() ? S.R : null;
    var h = ansichtKopf(REG_BY.overhead, 'Standortteam mit Jahresgehalt, Zuschlag und FTE je Jahr.', rasterSchalter('overhead') + '<button type="button" class="btn" data-act="oh-neu">+ Funktion</button>');
    if (rasterAn('overhead')) return h + rasterKarte('overhead');
    h += '<div class="card"><div class="tw"><table class="tb"><thead><tr><th>Funktion</th><th class="z">Jahresgehalt</th><th class="z">Zuschlag</th><th class="z">FTE ' + (jv || '') + '</th><th class="z">' + kostenKopf() + '</th>' + ZK_KOPF + '</tr></thead><tbody>';
    liste.forEach(function (f) {
      var r = rVon('overhead', f.id);
      h += wahlZeile('overhead', f.id, sel, '<td class="name">' + esc(f.name || f.id) + satzChip(f) + rwChip(f) + '</td><td class="z">' + euro(f.jahresgehalt) + '</td><td class="z">' + pct(f.zuschlag || 0) + '</td><td class="z">' + (r ? zahl(r.ressource[jv], 2) : '–') + '</td><td class="z">' + kostenText(r) + '</td>');
    });
    if (!liste.length) h += '<tr><td colspan="6" class="leer-text">Noch kein Overhead.</td></tr>';
    h += '</tbody>' + (R && liste.length ? '<tfoot><tr><td colspan="3">Summe</td><td class="z">' + zahl(summe(R.overhead.map(function (r) { return r.ressource[jv]; })), 2) + '</td><td class="z">' + euro(summeKosten(R.overhead)) + '</td><td></td></tr></tfoot>' : '') + '</table></div></div>';
    var i = liste.findIndex(function (f) { return f.id === sel; });
    if (i >= 0) {
      var f = liste[i], b = ['overhead', i], r = rVon('overhead', f.id), L = P.lohn || {};
      h += '<div class="card detail">' + detailKopf(f.name || f.id, 'overhead', 'oh-weg', i, rwKnopf('overhead', i)) + '<div class="felder">' + feld(b.concat('name'), 'Funktion', 'text') +
        feld(b.concat('jahresgehalt'), 'Jahresgehalt (Startjahr)', 'euro', { dez: 0 }) + feld(b.concat('zuschlag'), 'Zuschlag auf das Gehalt', 'pct') + (zeige('lose') ? feld(b.concat('los'), 'Los oder Bereich', 'text') : '') +
        verlauf(b.concat('fte'), 'FTE', 'zahl') + '</div>' + zuschlagBox('overhead', i) +
        (r ? '<details class="rw" open><summary>Rechenweg ' + jv + '</summary><div class="rechenweg">Kosten = Jahresgehalt × (1 + Steigerung ' + pct(L.steigerungOverhead || 0) + ')<sup>Jahre</sup> × (1 + Zuschlag ' + pct(f.zuschlag || 0) + ') × (1 + SV-AG ' + pct(L.svAG || 0) + ') × FTE <code>' + zahl(r.ressource[jv], 2) + '</code> × <code>' + zahl(S.R.monate[jv], 1) + '/12</code> = <b>' + euro(r.kosten[jv]) + '</b></div></details>' : '') + '</div>';
    }
    return h;
  };
  AKTIONEN['oh-neu'] = function () { var id = neueId('oh'); aendere(function (P) { (P.overhead = P.overhead || []).push({ id: id, name: 'Neue Funktion', jahresgehalt: 50000, fte: 1 }); }, 'Overhead angelegt'); S.sel.overhead = id; S.fokusNach = 'overhead.' + (S.P.overhead.length - 1) + '.name'; zeichne(); };
  AKTIONEN['oh-weg'] = function (t) { loeschen('overhead', +t.getAttribute('data-i'), 'overhead', 'Funktion'); };

  // ───── Investitionen ─────
  // Saisonprofil auf Werten aus dem Prozesszeitentool (Nr. 62)
  function spitzePztFeld(eigen) {
    return eigen.some(function (f) { return f.pzt; }) ? feld('spitze.auchPzt', 'Übernahme', 'bool', { text: 'auch auf FTE und Stunden aus dem Prozesszeitentool', erkl: 'nur, wenn dort ohne Monatsmengen geplant ist; sonst zählt die Spitze doppelt' }) : '';
  }
  ANSICHTEN.capex = function () {
    var P = S.P, liste = P.capex || [], sel = S.sel.capex, R = ok() ? S.R : null, js = jahre(), gwg = (P.kapital || {}).gwgGrenze !== undefined ? P.kapital.gwgGrenze : 1000;
    var h = ansichtKopf(REG_BY.capex, 'Wertverzehr im Vertrag, dazu Zinsen auf das gebundene Kapital und Wartung.', '<button type="button" class="btn" data-act="cx-neu">+ Investition</button>');
    h += '<div class="card"><h3>Kapital</h3><div class="felder eng">' + feld('kapital.zins', 'Kalkulatorischer Zins', 'pct') + feld('kapital.wartung', 'Wartung vom Anschaffungswert je Jahr', 'pct') +
      feld('kapital.gwgGrenze', 'GWG-Grenze (Stückpreis)', 'euro', { platzhalter: '1.000', dez: 0 }) + '</div></div>';
    h += '<div class="card"><div class="tw"><table class="tb"><thead><tr><th>Investition</th><th>Kategorie</th><th class="z" title="Stückpreis">Preis</th><th class="z">Menge</th><th class="z">Wert</th><th title="Nutzungsdauer in Monaten; ohne Angabe die Jahre der Abschreibung im Vertrag">Nutzung</th><th class="z">Restwert</th><th class="c">Zinsen</th><th class="z">' + kostenKopf() + '</th><th class="hk">Herkunft</th>' + ZK_KOPF + '</tr></thead><tbody>';
    liste.forEach(function (c) {
      var r = rVon('capex', c.id);
      h += wahlZeile('capex', c.id, sel, '<td class="name">' + esc(c.name || c.id) + satzChip(c) + hkEng(c) + (c.preis <= gwg ? '<span class="sub">GWG</span>' : '') + '</td><td>' + esc(c.kategorie || '–') + '</td><td class="z">' + euro(c.preis) + '</td><td class="z">' + zahl(c.menge === undefined ? 1 : c.menge) + '</td>' +
        '<td class="z">' + euro((c.preis || 0) * (c.menge === undefined ? 1 : c.menge)) + '</td><td' + cxNutzungTitel(c) + '>' + esc(cxNutzung(c)) + '</td><td class="z">' + euro(K.verwertungVon(c) === 'verkauf' ? c.restwert : 0) + '</td><td class="c">' + (c.zinsen ? '✓' : '') + '</td><td class="z">' + kostenText(r) + '</td><td class="hk">' + herkunftKnopf('capex', c) + '</td>');
    });
    if (!liste.length) h += '<tr><td colspan="11" class="leer-text">Noch keine Investition.</td></tr>';
    h += '</tbody>' + (R && liste.length ? '<tfoot><tr><td colspan="4">Summe</td><td class="z">' + euro(summe(liste.map(function (c) { return (c.preis || 0) * (c.menge === undefined ? 1 : c.menge); }))) + '</td><td colspan="3"></td><td class="z">' + euro(summeKosten(R.capex)) + '</td><td colspan="2"></td></tr></tfoot>' : '') + '</table></div></div>';
    var i = liste.findIndex(function (c) { return c.id === sel; });
    if (i >= 0) {
      var c = liste[i], b = ['capex', i], r = rVon('capex', c.id), jo = js.map(function (j) { return [j, String(j)]; });
      h += '<div class="card detail">' + detailKopf(c.name || c.id, 'capex', 'cx-weg', i, bsKnopf('capex', i) + rwKnopf('capex', i) + herkunftChip(c)) + '<div class="felder">' + feld(b.concat('name'), 'Bezeichnung', 'text') + feld(b.concat('kategorie'), 'Kategorie', 'text', { platzhalter: 'z. B. FFZ & Fahrzeuge' }) +
        feld(b.concat('preis'), 'Stückpreis', 'euro', { dez: 2 }) + feld(b.concat('menge'), 'Menge', 'zahl', { platzhalter: '1' }) +
        feld(b.concat('vonJahr'), 'Einsatz ab', 'wahl', { werte: jo, leer: 'wählen', nach: 'jahrZahl' }) + cxNutzungsFelder(b, c, jo) +
        feld(b.concat('einsatzBisJahr'), 'Einsatz bis', 'wahl', { werte: jo, leer: 'Ende der Laufzeit', nach: 'jahrZahl', erkl: 'Wartung und gebundenes Kapital laufen bis hier' }) +
        feld(b.concat('zinsen'), 'Zinsen', 'bool', { text: 'kalkulatorische Zinsen rechnen', erkl: 'auf das gebundene Kapital: Mittel aus Anfangs- und Endbestand je Monat × Zins ÷ 12' }) + (zeige('lose') ? feld(b.concat('los'), 'Los oder Bereich', 'text') : '') + '</div>' + abgleichBox('capex', i) + zuschlagBox('capex', i);
      if (r) h += '<h3 style="margin-top:14px">Zeitstrahl</h3><div class="tw"><table class="tb"><thead><tr><th>Jahr</th><th class="z">Abschreibung</th><th class="z">Wartung</th><th class="z">Zinsen</th><th class="z">Restwert</th><th class="z">Kosten</th></tr></thead><tbody>' +
        js.map(function (j) { var z = r.jahre[j]; return '<tr><td>' + j + '</td><td class="z">' + euro(z.afa) + '</td><td class="z">' + euro(z.wartung) + '</td><td class="z">' + euro(z.zinsen) + '</td><td class="z">' + (z.restwert ? '− ' + euro(z.restwert) : euro(0)) + '</td><td class="z">' + euro(r.kosten[j]) + '</td></tr>'; }).join('') +
        '</tbody></table></div><p class="hinweis tt">Kosten = Abschreibung + Wartung + Zinsen − Restwert (anteilig je Monat der Abschreibung). Wert ' + euro(r.wert) + ' über ' + zahl(r.monate, 1) + ' Monate, Einsatz ' + zahl(r.einsatzMonate, 1) + ' Monate, Wert am Ende ' + euro(r.restbuchwert) + ' (' + TEXTE.verwertung[r.fall] + ').</p>';
      h += '</div>';
    }
    return h;
  };
  // Nutzungsdauer und Verwertung (Nr. 60); „Abschreibung bis“ zählt nur ohne Nutzungsdauer, der Restwert nur bei Verkauf
  function cxNutzung(c) { return c.nutzungsdauer > 0 ? zahl(c.nutzungsdauer, 1).replace(/,0$/, '') + ' Mon.' : (c.vonJahr || '?') + '–' + (c.bisJahr || '?'); }
  function cxNutzungTitel(c) { return ' title="' + esc(TEXTE.verwertung[K.verwertungVon(c)]) + '"'; }
  function cxNutzungsFelder(b, c, jo) {
    var fall = K.verwertungVon(c), nd = c.nutzungsdauer > 0;
    return feld(b.concat('nutzungsdauer'), 'Nutzungsdauer', 'zahl', { einheit: 'Mon.', platzhalter: 'fehlt', erkl: 'wirtschaftliche Nutzungsdauer; ohne Angabe verteilt sich der Wert auf die Jahre im Vertrag' }) +
      (nd ? '' : feld(b.concat('bisJahr'), 'Abschreibung bis', 'wahl', { werte: jo, leer: 'wählen', nach: 'jahrZahl' })) +
      feld(b.concat('verwertung'), 'Nach dem Einsatz', 'wahl', { werte: werteVon(TEXTE.verwertung, K.VERWERTUNG), leer: TEXTE.verwertung[fall] + ' (abgeleitet)', erkl: 'Weiterverwendung: Der Vertrag trägt nur den Wertverzehr seiner Monate. Verkauf oder Rücknahme: Anschaffungswert − Nettoerlös. Keine: Der Vertrag trägt alles.' }) +
      (fall === 'verkauf' || c.restwert > 0 ? feld(b.concat('restwert'), 'Nettoerlös am Ende', 'euro', { dez: 0, erkl: 'nach Kosten der Verwertung' }) : '');
  }
  NACH_AENDERUNG.jahrZahl = function (P, p, v) { if (typeof v === 'string') setze(P, p, +v); };
  AKTIONEN['cx-neu'] = function (t) {
    var id = neueId('cx'), js = jahre();
    aendere(function (P) { var c = { id: id, name: 'Neue Investition', preis: 10000, menge: 1, zinsen: true }; if (js.length) { c.vonJahr = js[0]; c.bisJahr = js[js.length - 1]; } (P.capex = P.capex || []).push(c); }, 'Investition angelegt');
    S.sel.capex = id; S.fokusNach = 'capex.' + (S.P.capex.length - 1) + '.name'; if (t && t.hasAttribute('data-nach')) geheZu('capex'); else zeichne();
  };
  // Beschaffung eines Geräts wechseln: Kauf ↔ Leasing oder Miete (ENTSCHEIDUNGEN Nr. 55)
  function istGeraet(x) { return !!(x.pzt || x.ffzTyp || /(^|\/)ffz-/.test(x.lp || '') || x.kategorie === 'FFZ & Fahrzeuge'); }
  function bsKnopf(liste, i) {
    var x = S.P[liste][i];
    if (!x || !istGeraet(x) || (liste === 'positionen' && x.art !== 'leasing')) return '';
    return '<button type="button" class="btn klein" data-act="bs-wechsel" data-l="' + liste + '" data-i="' + i + '" title="Die Beschaffung führt die Kalkulation. Kennung, Verknüpfung, Anzahl und Verteilung bleiben, der Preis ist neu zu pflegen.">' + (liste === 'capex' ? 'Leasing statt Kauf' : 'Kauf statt Leasing') + '</button>';
  }
  AKTIONEN['bs-wechsel'] = function (t) {
    var l = t.getAttribute('data-l'), x = S.P[l] && S.P[l][+t.getAttribute('data-i')];
    if (!x) return;
    var id = x.id, nach = l === 'capex' ? 'opex' : 'capex';
    if (aendere(function (P) { window.PZKALKUE.wechsleBeschaffung(P, id); }, 'Beschaffung gewechselt: ' + (x.name || id) + (nach === 'capex' ? ' als Kauf' : ' als Leasing'))) geheZu(nach, id);
  };
  AKTIONEN['cx-weg'] = function (t) { loeschen('capex', +t.getAttribute('data-i'), 'capex', 'Investition'); };

  // ───── Sachkosten & Investitionen: Übersicht über alle Blöcke (U5, U18) ─────
  // Eine Zeile je Investition und Monatsposition mit Block und Kosten; ein Klick öffnet die Position im Reiter ihres Blocks.
  var SK_BLOECKE = ['capex', 'opex', 'miete', 'fremd', 'sopro'];
  ANSICHTEN.sachkosten = function () {
    var P = S.P, R = ok() ? S.R : null, zeilen = [];
    // U19: die häufigen Felder (Preis, bei Investitionen auch die Menge) stehen bearbeitbar in der Tabelle; alles Weitere im Reiter des Blocks
    (P.capex || []).forEach(function (c, i) { zeilen.push({ b: 'capex', x: c, r: rVon('capex', c.id), menge: c.menge === undefined ? 1 : c.menge, pp: ['capex', i, 'preis'], mp: ['capex', i, 'menge'], einheit: 'Stück' }); });
    (P.positionen || []).forEach(function (x, i) { if (SK_BLOECKE.indexOf(x.block) >= 0) zeilen.push({ b: x.block, x: x, r: rVon('positionen', x.id), pp: ['positionen', i, 'preisMonat'], einheit: TEXTE.bezug[x.bezug || 'monat'] }); });
    var sicht = SK_BLOECKE.filter(function (b) { return schrittSichtbar(b) || zeilen.some(function (z) { return z.b === b; }); });
    var h = ansichtKopf(REG_BY.sachkosten, 'Alle Sachkosten mit Block; Preis und Stückzahl sind hier änderbar, ein Klick auf die Zeile öffnet die Position.',
      sicht.map(function (b) { return '<button type="button" class="btn" data-act="' + (b === 'capex' ? 'cx-neu' : 'pos-neu') + '" data-block="' + b + '" data-nach="' + b + '">+ ' + { capex: 'Investition', opex: 'Betrieb & Leasing', miete: 'Fläche', fremd: 'Fremdleistung', sopro: 'Sonderprozess' }[b] + '</button>'; }).join(''));
    // Summen je Block
    h += '<div class="kacheln">' + sicht.map(function (b) {
      var zs = zeilen.filter(function (z) { return z.b === b; }), k = R ? summeKosten(zs.map(function (z) { return z.r; }).filter(Boolean)) : null;
      return '<button type="button" class="kachel knopf" data-go="' + b + '"><span class="kl">' + esc(REG_BY[b].titel) + '</span><span class="kv">' + (k === null ? '–' : euro(k)) + '</span><span class="ks">' + zs.length + (zs.length === 1 ? ' Position' : ' Positionen') + '</span></button>';
    }).join('') + '</div><div style="height:12px"></div>';
    h += '<div class="card"><div class="tw"><table class="tb"><thead><tr><th>Position</th><th>Block</th><th class="z">Preis</th><th class="z">Menge ' + (jahrSicht() || '') + '</th><th class="z">' + kostenKopf() + '</th><th></th></tr></thead><tbody>';
    zeilen.forEach(function (z) {
      var jv = jahrSicht(), m = z.b === 'capex' ? z.menge : (z.r ? z.r.ressource[jv] : null);
      h += '<tr class="wahl" data-go="' + z.b + '" data-sel="' + esc(z.x.id) + '" tabindex="0"><td class="name">' + esc(z.x.name || z.x.id) + satzChip(z.x) + hkEng(z.x) + '</td><td>' + esc(REG_BY[z.b].titel) + '</td>' +
        '<td class="z"><div class="zelle-einh">' + eingabe(z.pp, 'euro', { dez: 2, klasse: 'zelle', label: 'Preis ' + z.einheit + ' ' + (z.x.name || z.x.id) }) + '<span class="dim">' + z.einheit + '</span></div></td>' +
        '<td class="z">' + (z.mp ? eingabe(z.mp, 'zahl', { klasse: 'zelle kurz', label: 'Menge ' + (z.x.name || z.x.id), platzhalter: '1' }) : (m === null || m === undefined ? '–' : zahl(m, 2).replace(/,00$/, ''))) + '</td><td class="z">' + kostenText(z.r) + '</td><td class="hk">' + herkunftChip(z.x) + '</td></tr>';
    });
    if (!zeilen.length) h += '<tr><td colspan="6" class="leer-text">Noch keine Sachkosten.</td></tr>';
    h += '</tbody>' + (R && zeilen.length ? '<tfoot><tr><td colspan="4">Summe</td><td class="z">' + euro(summeKosten(zeilen.map(function (z) { return z.r; }).filter(Boolean))) + '</td><td></td></tr></tfoot>' : '') + '</table></div></div>';
    return h;
  };

  // ───── Monatspositionen (Betrieb & Leasing, Flächen & Miete, Fremdleistungen, Sonderprozesse) ─────
  function ansichtPositionen(block) {
    var P = S.P, alle = P.positionen || [], liste = alle.map(function (x, i) { return { x: x, i: i }; }).filter(function (o) { return o.x.block === block; }), sel = S.sel[block], jv = jahrSicht(), R = ok() ? S.R : null;
    var opex = block === 'opex', vorlauf = block === 'opex' || block === 'miete';
    var h = ansichtKopf(REG_BY[block], { opex: 'Leasing und Verbräuche als Preis × Menge.', miete: 'Flächen als Preis × Menge, z. B. m² × Mietpreis.', fremd: 'Leistungen Dritter als Preis × Menge.', sopro: 'Sonderprozesse mit eigenen Sätzen.' }[block],
      rasterSchalter(block) + '<button type="button" class="btn" data-act="pos-neu" data-block="' + block + '">+ Position</button>');
    if (rasterAn(block)) return h + rasterKarte(block);
    h += '<div class="card"><div class="tw"><table class="tb"><thead><tr><th>Position</th>' + (opex ? '<th>Art</th>' : '') + '<th class="z">Preis</th><th title="Bezug von Preis und Menge">Bezug</th><th class="z">Menge ' + (jv || '') + '</th><th class="c">Inflation</th>' + (vorlauf ? '<th class="z">Vorlauf</th>' : '') + '<th class="z">' + kostenKopf() + '</th><th class="hk">Herkunft</th>' + ZK_KOPF + '</tr></thead><tbody>';
    liste.forEach(function (o) {
      var x = o.x, r = rVon('positionen', x.id);
      h += wahlZeile(block, x.id, sel, '<td class="name">' + esc(x.name || x.id) + satzChip(x) + hkEng(x) + '</td>' + (opex ? '<td>' + esc(TEXTE.opexArt[x.art] || '–') + '</td>' : '') + '<td class="z">' + euro(x.preisMonat, 2) + '</td><td>' + esc(posBezug(x)) + '</td><td class="z">' + (r ? zahl(r.ressource[jv], 2).replace(/,00$/, '') : '–') + '</td>' +
        '<td class="c">' + (x.inflation ? '✓' : '') + '</td>' + (vorlauf ? '<td class="z">' + (x.vorlaufMonate !== undefined ? zahl(x.vorlaufMonate, 1) + ' Mon.' : '<span class="dim">Standard</span>') + '</td>' : '') + '<td class="z">' + kostenText(r) + '</td><td class="hk">' + herkunftKnopf('positionen', x) + '</td>');
    });
    if (!liste.length) h += '<tr><td colspan="' + (8 + (opex ? 1 : 0) + (vorlauf ? 1 : 0)) + '" class="leer-text">Noch keine Position.</td></tr>';
    var rs = R ? R.positionen.filter(function (x) { return x.block === block; }) : [];
    h += '</tbody>' + (R && liste.length ? '<tfoot><tr><td colspan="' + (5 + (opex ? 1 : 0) + (vorlauf ? 1 : 0)) + '">Summe</td><td class="z">' + euro(summeKosten(rs)) + '</td><td colspan="2"></td></tr></tfoot>' : '') + '</table></div>' +
      (vorlauf ? '<p class="hinweis tt" data-an="Vorlauf">Vorlauf: Monate vor SOP in der Projektierungsphase; „Standard“ sind die Monate aus ' + schritt('impl') + '.</p>' : '') + '</div>';
    var o = liste.filter(function (y) { return y.x.id === sel; })[0];
    if (o) {
      var x = o.x, b = ['positionen', o.i], r = rVon('positionen', x.id);
      h += '<div class="card detail">' + detailKopf(x.name || x.id, block, 'pos-weg', o.i, bsKnopf('positionen', o.i) + rwKnopf('positionen', o.i) + herkunftChip(x)) + '<div class="felder">' + feld(b.concat('name'), 'Bezeichnung', 'text') +
        (opex ? feld(b.concat('art'), 'Art', 'wahl', { werte: werteVon(TEXTE.opexArt, K.OPEX_ARTEN), leer: 'ohne' }) : '') +
        feld(b.concat('block'), 'Kostenblock', 'wahl', { werte: werteVon(TEXTE.block, K.POS_BLOECKE), leer: false, nach: 'blockWechsel' }) +
        posPreisFelder(b, x) + feld(b.concat('inflation'), 'Inflation', 'bool', { text: 'Preis steigt mit der Inflation' }) +
        (vorlauf ? feld(b.concat('vorlaufMonate'), 'Vorlauf vor SOP', 'zahl', { einheit: 'Mon.', platzhalter: 'Standard' }) : '') + (zeige('lose') ? feld(b.concat('los'), 'Los oder Bereich', 'text') : '') +
        posMenge(b, x) + '</div>' + abgleichBox('positionen', o.i) + zuschlagBox('positionen', o.i) +
        (r ? '<div class="kacheln" style="margin-top:12px">' + jahre().map(function (j) { return kachel(String(j), euro(r.kosten[j]), zahl(r.ressource[j], 2).replace(/,00$/, '') + posZeit(x, j), j === jv); }).join('') + '</div>' +
          '<p class="hinweis tt">' + posFormel(x) + '</p>' : '') + '</div>';
    }
    return h;
  }
  // Bezug von Preis und Menge (Nr. 61) steht am Feld: je Monat, je Jahr oder einmalig in einem Jahr
  function posPreisFelder(b, x) {
    var bz = x.bezug || 'monat';
    return feld(b.concat('bezug'), 'Bezug', 'wahl', { werte: werteVon(TEXTE.bezug, K.BEZUG.slice(1)), leer: 'je Monat', nach: 'bezugWechsel', erkl: 'gilt für Preis und Menge' }) +
      feld(b.concat('preisMonat'), { monat: 'Preis je Monat', jahr: 'Preis je Einheit', einmalig: 'Preis einmalig' }[bz], 'euro', { dez: 2 }) +
      (bz === 'einmalig' ? feld(b.concat('jahr'), 'fällt an im Jahr', 'wahl', { werte: jahre().map(function (j) { return [j, String(j)]; }), leer: 'erstes Jahr', nach: 'jahrZahl' }) : '');
  }
  function posBezug(x) { return TEXTE.bezug[x.bezug || 'monat'] + (x.bezug === 'einmalig' ? ' ' + (x.jahr || jahre()[0] || '') : ''); }
  function posMenge(b, x) {
    var jahr = x.bezug === 'jahr';
    return verlauf(b.concat('menge'), jahr ? 'Menge je Jahr' : 'Menge', 'zahl', { standard: 1, erkl: 'leer im Startjahr: 1' + (jahr ? '; Menge eines vollen Jahres, angebrochene Jahre zählen anteilig' : '') });
  }
  function posFormel(x) {
    return 'Kosten = Preis' + (x.inflation ? ' (ab dem zweiten Jahr mit Inflation)' : '') + ' × Menge' + { monat: ' × Monate im Jahr', jahr: ' × Anteil des Jahres im Vertrag', einmalig: ' im genannten Jahr' }[x.bezug || 'monat'] + '.';
  }
  function posZeit(x, j) { return x.bezug === 'einmalig' ? ' einmalig' : ' × ' + (x.bezug === 'jahr' ? zahl(S.R.monate[j] / 12, 2) + ' Jahr' : zahl(S.R.monate[j], 1) + ' Mon.'); }
  NACH_AENDERUNG.bezugWechsel = function (P, p, v) { var x = hole(P, pfad(p).slice(0, -1)); if (v !== 'einmalig') delete x.jahr; };
  ['opex', 'miete', 'fremd', 'sopro'].forEach(function (b) { ANSICHTEN[b] = function () { return ansichtPositionen(b); }; });
  NACH_AENDERUNG.blockWechsel = function (P, p, v) { var x = hole(P, pfad(p).slice(0, -1)); if (v !== 'opex') delete x.art; S.sel[v] = x.id; S.view = v; history.replaceState(null, '', '#/' + v); };
  AKTIONEN['pos-neu'] = function (t) {
    var block = t.getAttribute('data-block'), id = neueId({ opex: 'op', miete: 'mi', fremd: 'fr', sopro: 'sp' }[block]);
    aendere(function (P) { var x = { id: id, block: block, name: 'Neue Position', preisMonat: 0, menge: 1 }; if (block === 'opex') x.art = 'verbrauch'; (P.positionen = P.positionen || []).push(x); }, 'Position angelegt');
    S.sel[block] = id; S.fokusNach = 'positionen.' + (S.P.positionen.length - 1) + '.name'; if (t.hasAttribute('data-nach')) geheZu(block); else zeichne();
  };
  AKTIONEN['pos-weg'] = function (t) { loeschen('positionen', +t.getAttribute('data-i'), S.view, 'Position'); };

  // ───── Implementierung ─────
  ANSICHTEN.impl = function () {
    var P = S.P, I = P.implementierung || {}, R = ok() ? S.R : null, imp = R && R.implementierung[0], team = I.team || [];
    var fkt = (P.personal || []).concat(P.overhead || []).map(function (f) { return [f.id, f.name || f.id]; });
    var h = ansichtKopf(REG_BY.impl, 'In der Projektierungsphase vor SOP laufen Miete und Betrieb an und die Teams bauen auf.');
    h += '<div class="cards"><div class="card"><h3>Projektierungsphase und Verrechnung</h3><div class="felder">' +
      feld('implementierung.monate', 'Projektierungsmonate vor SOP', 'zahl', { einheit: 'Mon.' }) +
      feld('implementierung.monateBlock.opex', 'Monate für Betrieb', 'zahl', { einheit: 'Mon.', platzhalter: zeigWert(I.monate, 'zahl') || 'wie oben' }) +
      feld('implementierung.monateBlock.miete', 'Monate für Miete', 'zahl', { einheit: 'Mon.', platzhalter: zeigWert(I.monate, 'zahl') || 'wie oben' }) +
      feld('implementierung.umlage', 'Kosten fallen an', 'wahl', { werte: werteVon(TEXTE.umlage, ['jahr1', 'laufzeit']), leer: 'im ersten Jahr (Standard)' }) +
      feld('implementierung.verrechnung', 'Verrechnung', 'wahl', { werte: werteVon(TEXTE.verrechnung, K.VERRECHNUNG), leer: 'Einmalpreis (Standard)' }) +
      (I.verrechnung === 'keine' ? feld('implementierung.begruendung', 'Begründung (Pflicht)', 'text', { breit: true }) : '') +
      '</div>' +
      '<p class="hinweis">' + ({ umlage: 'Umlage: Die Implementierung muss in ' + schritt('verteilung') + ' auf die laufenden Preise verteilt werden; bei vorzeitiger Kündigung fehlt der noch nicht verdiente Rest.', keine: 'Keine Verrechnung senkt die Marge; die Überleitung zeigt den Betrag gelb (mit Begründung) oder rot.' }[I.verrechnung] || 'Einmalpreis: Der Kern legt dafür einen eigenen Preisbaustein „Implementierung (Einmalpreis)“ an.') + '</p></div>';
    h += '<div class="card"><h3>Kosten der Implementierung</h3>' + (imp ? '<div class="tw"><table class="tb"><thead><tr><th>Posten</th><th class="z">Grundlage</th><th class="z">Kosten</th></tr></thead><tbody>' +
      imp.posten.map(function (x) { return '<tr><td>' + esc(x.name || '–') + '<span class="sub">' + esc(x.block ? TEXTE.block[x.block] : TEXTE.team[x.team] || 'Team') + '</span></td><td class="z">' + (x.block ? zahl(x.monate, 1) + ' Mon.' : zahl(x.mannwochen, 1) + ' MW × ' + zahl(x.wochenstunden, 1) + ' h × ' + euro(x.stundensatz, 2)) + '</td><td class="z">' + euro(x.kosten) + '</td></tr>'; }).join('') +
      '</tbody><tfoot><tr><td colspan="2">Summe' + (I.umlage === 'laufzeit' ? ' (anteilig über die Laufzeit)' : ' (im ersten Jahr)') + '</td><td class="z">' + euro(summe(imp.posten.map(function (x) { return x.kosten; }))) + '</td></tr></tfoot></table></div>'
      : '<p class="leer-text">Keine Kosten: Projektierungsmonate und Teams fehlen.</p>') + '</div></div>';
    h += '<div class="card"><div class="card-kopf"><h3>Implementierungsteams</h3><div class="aktionen"><button type="button" class="btn klein" data-act="team-neu">+ Teammitglied</button></div></div>' +
      (team.length ? '<div class="tw"><table class="tb"><thead><tr><th>Bezeichnung</th><th>Team</th><th>Funktion (Selbstkosten je Stunde)</th><th class="z">Mann-Wochen</th><th class="z">Wochenstunden</th><th class="z">Stundensatz</th><th><span class="sr-only">Aktion</span></th></tr></thead><tbody>' +
        team.map(function (t, k) {
          var b = ['implementierung', 'team', k];
          return '<tr><td>' + eingabe(b.concat('name'), 'text', { klasse: 'zelle', label: 'Bezeichnung' }) + '</td><td>' + eingabe(b.concat('team'), 'wahl', { klasse: 'zelle', werte: werteVon(TEXTE.team, ['standort', 'anlauf']), leer: 'automatisch', label: 'Team' }) + '</td>' +
            '<td>' + eingabe(b.concat('funktion'), 'wahl', { klasse: 'zelle', werte: fkt, leer: 'keine (Stundensatz)', label: 'Funktion' }) + '</td><td class="z">' + eingabe(b.concat('mannwochen'), 'zahl', { klasse: 'zelle', label: 'Mann-Wochen' }) + '</td>' +
            '<td class="z">' + eingabe(b.concat('wochenstunden'), 'zahl', { klasse: 'zelle', label: 'Wochenstunden', platzhalter: t.funktion ? 'aus Kalender' : '40' }) + '</td><td class="z">' + (t.funktion ? '<span class="dim">aus Funktion</span>' : eingabe(b.concat('stundensatz'), 'euro', { klasse: 'zelle', dez: 2, label: 'Stundensatz' })) + '</td>' +
            '<td class="c"><button type="button" class="ib weg" data-act="team-weg" data-k="' + k + '" aria-label="Teammitglied löschen">✕</button></td></tr>';
        }).join('') + '</tbody></table></div>' : '<p class="leer-text">Kein Team. Standortteam mit Funktion aus Personal oder Overhead, Anlaufteam mit Stundensatz.</p>') + '</div>';
    return h;
  };
  AKTIONEN['team-neu'] = function () { aendere(function (P) { var I = P.implementierung = P.implementierung || {}; (I.team = I.team || []).push({ name: 'Anlaufteam', team: 'anlauf', mannwochen: 4, stundensatz: 60 }); }, 'Teammitglied angelegt'); };
  AKTIONEN['team-weg'] = function (t) { var k = +t.getAttribute('data-k'); aendere(function (P) { P.implementierung.team.splice(k, 1); if (!P.implementierung.team.length) delete P.implementierung.team; }, 'Teammitglied gelöscht'); };
