  /* Projekt & Zeitraum, Kalender & Lohn, Schichtmodelle */
  // Kopfdaten: Was der Leitstand vorgibt, ist gesperrt, bis der Kopf gelöst wird (Nr. 63)
  function kopfVorgabe() { return ((S.P.quellen || {}).leitstand || {}).kopf || null; }
  function kopfKarte() {
    var v = kopfVorgabe(), frei = !!(S.P.kopf || {}).frei, h = '<div class="card" id="kopfdaten"><div class="card-kopf"><h3>Kopfdaten</h3>';
    function f(k, label, o) {
      var zu = !!(v && v[k] && !frei);
      return feld('kopf.' + k, label, 'text', mitO(o, zu ? { ro: true, titel: 'Vom Leitstand vorgegeben. „Lösen“ gibt das Feld frei.' } : {}));
    }
    if (v) h += '<div class="aktionen"><span class="chip">' + (frei ? 'vom Leitstand gelöst' : 'vom Leitstand') + '</span><button type="button" class="btn klein" data-act="' + (frei ? 'kopf-sperren' : 'kopf-loesen') + '" title="' +
      (frei ? 'Setzt Projekt, Kunde, Standort und Nummer der übernommenen Vorgaben wieder ein.' : 'Projekt, Kunde, Standort und Nummer hier ändern. Der Leitstand meldet dann die Abweichung.') + '">' + (frei ? 'Wieder vom Leitstand' : 'Lösen') + '</button></div>';
    return h + '</div><div class="felder">' + f('name', 'Projekt', { breit: true }) + f('kunde', 'Kunde') + f('standort', 'Standort') + feld('kopf.bearbeiter', 'Bearbeiter', 'text') + '</div>' + infoFelder('kopf', f('nummer', 'Angebotsnummer')) + '</div>';
  }
  // Laufzeit geändert: Investitionen, die im ersten Jahr beginnen oder im letzten enden, gehen mit. Sonst fehlten ihre Kosten in den neuen Jahren
  NACH_AENDERUNG.laufzeit = function (P) {
    var alt = ok() ? S.R.jahre : [], neu = jahreAusZeitraum(); if (!alt.length || !neu.length) return;
    (P.capex || []).forEach(function (c) {
      if (c.vonJahr === alt[0]) c.vonJahr = neu[0];
      if (c.bisJahr === alt[alt.length - 1]) c.bisJahr = neu[neu.length - 1];
    });
  };
  AKTIONEN['kopf-loesen'] = function () { aendere(function (P) { P.kopf.frei = true; }, 'Kopfdaten vom Leitstand gelöst'); };
  AKTIONEN['kopf-sperren'] = function () {
    var v = kopfVorgabe(); if (!v) return;
    aendere(function (P) { delete P.kopf.frei; Object.keys(v).forEach(function (k) { P.kopf[k] = v[k]; }); }, 'Kopfdaten wieder wie im Leitstand');
  };
  ANSICHTEN.projekt = function () {
    var P = S.P, R = ok() ? S.R : null, regel = P.preisregel || 'festpreis';
    var h = ansichtKopf(REG_BY.projekt, 'Kopfdaten, Laufzeit und die Regeln, nach denen Preise gebildet und freigegeben werden.');
    h += '<div class="cards">';
    h += kopfKarte();
    var jahrText = R ? R.jahre.map(function (j) { return '<span class="chip">' + j + ' · ' + zahl(R.monate[j], 1) + ' Mon.</span>'; }).join(' ') : '<span class="dim">–</span>';
    h += '<div class="card"><h3>Laufzeit</h3><div class="felder">' + feld('zeitraum.sop', 'Start (SOP)', 'datum', { nach: 'laufzeit' }) + feld('zeitraum.eop', 'Ende', 'datum', { nach: 'laufzeit' }) +
      (zeige('option') ? feld('zeitraum.optionBis', 'Option bis (über das Ende hinaus)', 'datum', { erkl: 'Verlängerung, die der Kunde ziehen kann: getrennt bewertet, nicht im Laufzeitumsatz (Management-Summary)' }) + lightMarke('option') : '') + '</div>' +
      '<div class="feld breit" style="margin-top:10px"><span class="lbl">Projektjahre' + (R ? ' · ' + zahl(R.laufzeitMonate, 1) + ' Monate' : '') + '</span><div style="display:flex;gap:6px;flex-wrap:wrap">' + jahrText + '</div>' +
      '<span class="erkl">Erstes Jahr auf eine Nachkommastelle abgerundet, letztes aufgerundet (wie die Mappe).</span></div>' + infoFelder('zeit', feld('zeitraum.vergabe', 'Vergabe', 'datum') + feld('zeitraum.preiseBis', 'Preise gelten bis', 'datum', { erkl: 'Bindefrist des Angebots; steht in der Preisanlage' })) + '</div>';
    h += annahmenKarte(P) + grobKarte();
    h += anlaufKarte(P, R);
    h += '<div class="card"><h3>Preisregel</h3><div class="felder">' + feld('preisregel', 'Preisregel des Angebots', 'wahl', { werte: werteVon(TEXTE.regel, K.REGELN), leer: 'Festpreis (Standard)' }) +
      feld('nachkommastellen', 'Nachkommastellen der Preise', 'ganz', { platzhalter: 'automatisch', erkl: 'leer: unter ' + K.STELLEN_GRENZE + ' € vier Stellen, sonst zwei; je Preisbaustein übersteuerbar' });
    if (regel === 'gleitklausel' || regel === 'kunde' || (P.preise || []).some(function (p) { return p.preisregel === 'gleitklausel' || p.preisregel === 'kunde'; })) {
      h += feld('preisformel.personalanteil', 'Personalanteil der Formel', 'pct', { platzhalter: 'je Baustein', erkl: 'leer: Personalanteil des Preisbausteins aus der Kalkulation' });
      h += feld('preisformel.festanteil', 'Festanteil der Gleitklausel', 'pct', { platzhalter: 'je Baustein', erkl: 'gleitet nicht; leer: Investitionen, Positionen ohne Inflation und Implementierung des Preisbausteins' });
      h += feld('preisformel.abschlag', 'Produktivitätsabschlag je Jahr', 'pct', { erkl: 'nur Kundenformel' });
      h += verlauf('preisformel.lohnsteigerung', 'Lohnsteigerung der Formel', 'pct', { erkl: 'leer: Lohnsteigerung (Standard) aus Kalender & Lohn' });
      h += verlauf('preisformel.inflation', 'Inflation der Formel', 'pct', { erkl: 'leer: Inflation aus Kalender & Lohn' });
    }
    h += '</div><p class="hinweis tt">Festpreis: ein Preis über die Laufzeit. Preis je Jahr: eigener Preis für jedes Jahr. Gleitklausel: Basispreis × (Festanteil + Personalanteil × Lohnindex + Rest × Inflationsindex), als Kostenelementeklausel nur für Kosten, die tatsächlich steigen. Kundenformel: nur der Personalanteil gleitet, abzüglich Produktivitätsabschlag.</p></div>';
    h += '<div class="card"><h3>Freigabe und Währung</h3><div class="felder">' +
      feld('zielmarge', 'Ziel-EBITA-Marge (EBITA vom Umsatz)', 'pct', { erkl: 'Wert der Gesellschaft, nach Risikozuschlag und vor kalkulatorischen Zinsen; verglichen wird mit Ziel-EBITA-Marge + Risikoanteil. Preise unter der Kalkulation gibt die Vertriebsleitung frei, solange sie gehalten wird' }) +
      feld('gpMindest', 'Mindest-GP-Marge im Walkaway', 'pct', { platzhalter: 'Gesellschaft', erkl: 'Gross Profit = EBITA + HV + BU, vom Umsatz zum Walkaway (Preis ohne Verhandlungsaufschlag); darunter gibt die Geschäftsführung frei' }) +
      feld('angebot.waehrung', 'Angebotswährung', 'text', { platzhalter: 'EUR' }) + feld('angebot.kurs', 'Kurs (Einheiten je €)', 'zahl', { platzhalter: '1' }) + '</div>' + infoFelder('stand', feld('stammdatenStand', 'Stand der Stammdaten', 'text', { platzhalter: 'z. B. 2026-12' })) + '</div>';
    h += '</div>';
    return h;
  };

  // Anlaufkurve (ENTSCHEIDUNGEN Nr. 33): Leistungsgrad ab Start, linear auf 100 %; Wirkung als Mehrkosten und FTE im ersten Jahr
  // Abschnitt N: Für Funktionen mit Arbeitszeit aus dem Prozesszeitentool gilt der Kalender der Kalkulation nicht
  function kalenderGilt(P, R) {
    var j0 = R && R.jahre[0], az = R ? (R.personal || []).filter(function (x) { return x.typ === 'personal' && x.jahre[j0] && x.jahre[j0].kalender === 'prozesszeitentool'; }).map(function (x) { return x.name; }) : [];
    if (!az.length) return '';
    var alle = (P.personal || []).filter(function (f) { return f.herkunft !== 'fremd'; }).length;
    return '<p class="hinweis" id="kalender-gilt">' + (az.length === alle ? 'Alle Funktionen des eigenen Personals' : 'Die Funktionen ' + esc(az.join(', '))) +
      ' rechnen mit Arbeitszeit und Ausfall je Kopf aus dem Prozesszeitentool. Dieser Kalender gilt ' + (az.length === alle ? 'nur noch' : 'für die übrigen Funktionen,') + ' für das indirekte Personal und geschätzte Stunden des Fremdpersonals.</p>';
  }
  // Pause (Nr. 58): Die Pausenstunden kommen aus dem Prozesszeitentool, die Bezahlung regelt die Kalkulation. Die Erklärung hängt als Tooltip
  // an der Auswahl; sichtbar bleibt, worauf die Wahl wirkt (nur wenn Funktionen Pausenstunden tragen oder die Pause als bezahlt gewählt ist).
  function pauseHinweis(P) {
    var mit = (P.personal || []).filter(function (f) { return f.herkunft !== 'fremd' && f.pzt && f.pausenStunden && K.bedarfVon(f) === 'stunden'; });
    var pz = ((P.quellen || {}).prozesszeitentool || {}).pause, bezahlt = K.PAUSE.indexOf((P.lohn || {}).pause) > 0;
    var plan = pz && istZahl(pz.minutenJeSchicht) && pz.minutenJeSchicht > 0 ? 'Planung im Prozesszeitentool mit ' + zahl(pz.minutenJeSchicht, 0) + ' Minuten Pause je Schicht' + (pz.regel === 'gemeinsam' ? ', gemeinsam genommen' : pz.regel === 'versetzt' ? ', versetzt genommen' : '') + '. ' : '';
    var h = '<p class="hinweis tt" data-an="Pause">Das Prozesszeitentool liefert Arbeitsstunden ohne Pause und daneben die Pausenstunden. Ob die Pause bezahlt wird, regelt der Tarif. Bei bezahlter Pause zählen die Pausenstunden zur bezahlten Zeit; die Köpfe folgen weiter den Arbeitsstunden. ' +
      '„Ohne Zuschlag“: Der Schichtzuschlag gilt nur für die Arbeitsstunden. Steuerfrei (§ 3b EStG) bleibt der Zuschlag nur für geleistete Arbeit. Die Wahl wirkt auf Funktionen, deren Bedarf aus den Personenstunden des Prozesszeitentools rechnet.</p>';
    if (!mit.length && !bezahlt) return h;
    return h + '<p class="hinweis" id="pause-hinweis">Pause: ' + esc(plan) + (mit.length ? 'Die Wahl wirkt auf ' + (mit.length === 1 ? esc(mit[0].name || mit[0].id) : mit.length + ' Funktionen') + ' mit Pausenstunden aus dem Prozesszeitentool.'
      : 'Derzeit trägt keine Funktion Pausenstunden aus dem Prozesszeitentool; die Wahl wirkt erst nach einer Übergabe ohne Tarif mit Pause.') + '</p>';
  }
  // Wirkung des Anlaufs: nur Funktionen, auf die er wirkt (Werte aus dem Prozesszeitentool erst mit dem Schalter)
  function anlaufWirkung(A, R) {
    var pers = R.personal || [], j0 = R.jahre[0], fte = 0, mehr = 0;
    if (!pers.some(function (p) { return !p.ohneAnlauf; })) {
      return '<p class="hinweis" id="anlauf-ohne">Ohne Wirkung: ' + (pers.length ? 'Alle Funktionen kommen aus dem Prozesszeitentool.' : 'Es gibt noch kein direktes Personal.') + '</p>';
    }
    pers.forEach(function (p) {
      var z = p.herkunft === 'fremd' ? null : (p.jahre || {})[j0]; if (!z) return;
      var b = typeof z.fteBrutto === 'number' ? z.fteBrutto : (z.fteNetto || 0); fte += b; mehr += b * (1 - 1 / (z.anlaufFaktor || 1));
    });
    return '<div class="felder eng" style="margin-top:10px">' + anzeige('Mehrkosten des Anlaufs', euro(A.mehrkostenSumme), { erkl: 'direktes Personal, über die Laufzeit' }) +
      anzeige('Mehrbedarf ' + j0, '+' + pct((A.faktor[j0] || 1) - 1, 1), { erkl: zahl(A.mehrMonate, 2) + ' Monate volle Besetzung' }) +
      (fte ? anzeige('FTE ' + j0, zahl(fte, 2), { erkl: 'davon ' + zahl(mehr, 2) + ' Anlauf' }) : '') + '</div>';
  }
  function anlaufKarte(P, R) {
    var A = R && R.anlauf, h = '<div class="card" id="anlauf-karte"><h3>Anlauf</h3>';
    if (!P.anlauf) {
      return h + '<p class="hinweis">Diese Kalkulation rechnet ohne Anlauf (volle Leistung ab Start). Neue Kalkulationen beginnen mit ' +
        pct(K.ANLAUF_VORGABE.leistungsgrad, 0) + ' → 100 % in ' + K.ANLAUF_VORGABE.monate + ' Monaten.</p>' +
        '<button type="button" class="btn" data-act="anlauf-vorgabe">Anlauf ' + pct(K.ANLAUF_VORGABE.leistungsgrad, 0) + ' → 100 % in ' + K.ANLAUF_VORGABE.monate + ' Monaten ansetzen</button></div>';
    }
    h += '<div class="felder">' + feld('anlauf.leistungsgrad', 'Leistungsgrad zum Start', 'pct', { platzhalter: '100', erkl: 'steigt linear auf 100 %; 100 % heißt kein Anlauf' }) +
      feld('anlauf.monate', 'Dauer bis 100 %', 'zahl', { einheit: 'Mon.', platzhalter: '0' }) +
      ((P.personal || []).some(function (f) { return f.pzt; }) ? feld('anlauf.auchPzt', 'Übernahme', 'bool', { text: 'auch auf FTE und Stunden aus dem Prozesszeitentool', erkl: 'nur, wenn die Planung dort den Anlauf nicht enthält; sonst zählt er doppelt' }) : '') + '</div>';
    return h + (A && A.aktiv && R.jahre.length ? anlaufWirkung(A, R) : '') + '</div>';
  }
  AKTIONEN['anlauf-vorgabe'] = function () {
    aendere(function (P) { P.anlauf = { leistungsgrad: K.ANLAUF_VORGABE.leistungsgrad, monate: K.ANLAUF_VORGABE.monate }; }, 'Anlauf angesetzt');
  };

  ANSICHTEN.kalender = function () {
    var P = S.P, R = ok() ? S.R : null, js = jahre(), L = P.lohn || {}, j0 = js[0];
    var h = ansichtKopf(REG_BY.kalender, 'Abwesenheiten bestimmen die produktiven Stunden und die Soziallöhne.');
    h += '<div class="cards w430"><div class="card"><h3>Kalender</h3><div class="felder eng">' +
      feld('kalender.urlaub', 'Urlaub', 'zahl', { einheit: 'Tage', platzhalter: '30' }) + feld('kalender.freistellung', 'Freistellung', 'zahl', { einheit: 'Tage', platzhalter: '0' }) +
      feld('kalender.krankheit', 'Krankheit', 'zahl', { einheit: 'Tage', platzhalter: '15', erkl: 'bezahlte Krankheitstage je Mitarbeiter und Jahr. Vorgabe 15 nach deutschen Krankenkassenberichten 2025 (Krankenstand rund 5 %, im Lager höher); je Land prüfen' }) + feld('kalender.stundenTag', 'Stunden je Tag', 'zahl', { einheit: 'h', platzhalter: '8', erkl: 'Arbeitszeit je Anwesenheitstag ohne Pause, wie die Arbeitszeit je Schicht im Prozesszeitentool' }) +
      feld('kalender.kundenAT', 'Arbeitstage Kunde', 'zahl', { einheit: 'Tage', platzhalter: '250' }) + feld('kalender.azSchicht', 'Arbeitszeit je Schicht', 'zahl', { einheit: 'h', platzhalter: '8' }) +
      verlauf('kalender.feiertage', 'Feiertage auf Werktagen', 'zahl', { einheit: 'Tage', erkl: 'aus Land und Bundesland; fehlen sie, ist die Anwesenheit zu hoch' }) +
      verlauf('kalender.inflation', 'Inflation', 'pct', { erkl: 'Monatspositionen mit „Inflation“ steigen ab dem zweiten Jahr' }) + '</div>' + kalenderGilt(P, R) + '</div>' + landKarte(P);
    h += '<div class="card"><h3>Produktive Stunden je Jahr</h3>' + (R ? '<div class="tw"><table class="tb eng"><thead><tr><th>Jahr</th><th class="z">Tage</th><th class="z" title="Wochenendtage">WE-Tage</th><th class="z">Feiertage</th><th class="z" title="Anwesenheitstage">Anw.-Tage</th><th class="z" title="Produktive Stunden">Prod. Stunden</th><th class="z" title="Quote der bezahlten Abwesenheit">Bez. Abw.</th></tr></thead><tbody>' +
      js.map(function (j) { var c = R.kalender[j]; return '<tr><td>' + j + '</td><td class="z">' + c.tage + '</td><td class="z">' + c.wochenende + '</td><td class="z">' + zahl(c.feiertage, 1) + '</td><td class="z">' + zahl(c.anwesenheit, 1) + '</td><td class="z">' + zahl(c.prodStunden, 0) + '</td><td class="z">' + pct(c.quoteBezahlteAbwesenheit) + '</td></tr>'; }).join('') +
      '</tbody></table></div><p class="hinweis tt" data-an="Anwesenheit">Anwesenheit = Tage − Wochenende − Feiertage − Urlaub − Freistellung − Krankheit; Quote der bezahlten Abwesenheit = (Feiertage + Urlaub + Freistellung + Krankheit) ÷ Anwesenheit → Soziallöhne.</p>' : '<p class="leer-text">Rechnung gesperrt, siehe Prüfungen.</p>') + '</div></div>';
    // Tarif je Lohngruppe
    var tarif = L.tarif || {}, lgs = Object.keys(tarif).sort(function (a, b) { return (+a || 0) - (+b || 0) || (a < b ? -1 : 1); });
    var nutzer = function (lg) { return (P.personal || []).filter(function (f) { return f.herkunft !== 'fremd' && String(f.lg) === String(lg); }).map(function (f) { return f.name || f.id; }); };
    h += '<div class="cards"><div class="card"><div class="card-kopf"><h3>Tarif je Lohngruppe' + (j0 ? ' · Startjahr ' + j0 : '') + '</h3><div class="aktionen"><input class="zelle" id="neu-lg" style="width:90px" placeholder="LG" aria-label="neue Lohngruppe"><button type="button" class="btn klein" data-act="lg-neu">+ Lohngruppe</button></div></div>' +
      (lgs.length ? '<div class="tw"><table class="tb"><thead><tr><th>LG</th><th class="z">Tarif ' + (j0 || '') + ' €/h</th><th class="z">Steigerung</th><th>genutzt von</th><th><span class="sr-only">Aktion</span></th></tr></thead><tbody>' +
        lgs.map(function (lg) {
          var st = (L.steigerung || {})[lg], stv = typeof st === 'object' && st ? jw(st, js[1], null) : st;
          // Tarif je Jahr (z. B. aus der Projektakte): die Zelle ändert nur das Startjahr, spätere Tarife bleiben und gelten in ihrem Jahr
          var tj = tarif[lg] !== null && typeof tarif[lg] === 'object' ? tarif[lg] : null, spaeter = tj ? js.slice(1).filter(function (j) { return typeof tj[j] === 'number'; }) : [];
          return '<tr><td class="name">' + esc(lg) + '</td><td class="z">' + eingabe(tj && j0 ? ['lohn', 'tarif', lg, String(j0)] : ['lohn', 'tarif', lg], 'euro', { wert: jw(tarif[lg], j0, null), dez: 2, klasse: 'zelle', label: 'Tarif LG ' + lg }) +
            (spaeter.length ? '<div class="dim" style="font-size:11px">' + spaeter.map(function (j) { return j + ': ' + zahl(tj[j], 2) + ' €'; }).join(' · ') + '</div>' : '') + '</td>' +
            '<td class="z">' + eingabe(['lohn', 'steigerung', lg], 'pct', { wert: stv, klasse: 'zelle', label: 'Steigerung LG ' + lg, platzhalter: L.steigerungStandard !== undefined ? zeigWert(L.steigerungStandard, 'pct') + ' (Standard)' : 'Standard' }) + '</td>' +
            '<td>' + (esc(nutzer(lg).join(', ')) || '<span class="dim">–</span>') + '</td><td class="c"><button type="button" class="ib weg" data-act="lg-weg" data-id="' + esc(lg) + '" aria-label="Lohngruppe ' + esc(lg) + ' löschen" title="Lohngruppe löschen">✕</button></td></tr>';
        }).join('') + '</tbody></table></div>' : '<p class="leer-text">Noch keine Lohngruppe. Tarif aus dem Tarifvertrag des Standorts eintragen.</p>') +
      '<p class="hinweis tt" data-an="Steigerung">Leere Steigerung: Lohnsteigerung (Standard). Der Tarif gilt im Startjahr; die Folgejahre rechnet der Kern mit der Steigerung. Nennt die Projektakte für ein Jahr einen eigenen Tarif (abgeschlossener Tarifvertrag), steht er unter dem Startwert und gilt in seinem Jahr.</p></div>';
    h += '<div class="card"><h3>Lohnnebenkosten und Steigerungen</h3><div class="felder eng">' +
      feld('lohn.steigerungStandard', 'Lohnsteigerung (Standard)', 'pct', ersetztDurchIndex('lohn')) + feld('lohn.steigerungOverhead', 'Gehaltssteigerung indirektes Personal', 'pct', ersetztDurchIndex('overhead')) +
      feld('lohn.praemien', 'Prämien vom Lohn', 'pct') + feld('lohn.svAG', 'Sozialversicherung AG', 'pct', svHinweis()) + feld('lohn.uvAG', 'davon Unfallversicherung', 'pct', { erkl: 'zählt auch auf steuerfreie Zuschläge' }) +
      feld('lohn.lohnnebengemeinkosten', 'Lohnnebengemeinkosten', 'pct') +
      feld('lohn.abwesenheitBasis', 'Bezahlte Abwesenheit auf', 'wahl', { werte: [['voll', 'Lohn mit Zuschlägen'], ['grundlohn', 'nur Grundlohn (V6.1)']], leer: false }) +
      feld('lohn.pause', 'Pause', 'wahl', { werte: [['unbezahlt', 'unbezahlt'], ['bezahlt', 'bezahlt mit Zuschlag'], ['bezahltOhneZuschlag', 'bezahlt ohne Zuschlag']], leer: false }) + '</div>' +
      pauseHinweis(P) +
      '<p class="hinweis tt" data-an="Bezahlte Abwesenheit auf">Urlaub, Feiertage und Krankheit werden mit dem Lohn bezahlt, der ohne den Ausfall gezahlt worden wäre: mit regelmäßigen Schichtzuschlägen und Prämien (§ 11 BUrlG, §§ 2, 4 EFZG). „Nur Grundlohn“, wenn der Tarifvertrag es so regelt. Auf den steuerfreien Teil der Schichtzuschläge (§ 3b EStG) rechnet der Kern keine Sozialversicherung, bis zu einem Grundlohn von 25 €/h und außer der Unfallversicherung (§ 1 SvEV).</p>' +
      '<h3 style="margin-top:14px">Abwesenheiten des indirekten Personals</h3><div class="felder eng">' +
      ['urlaub', 'freistellung', 'krankheit'].map(function (f) { return feld('kalender.overhead.' + f, { urlaub: 'Urlaub', freistellung: 'Freistellung', krankheit: 'Krankheit' }[f], 'zahl', { einheit: 'Tage', platzhalter: zeigWert(hole(P, 'kalender.' + f), 'zahl') || 'wie direkt' }); }).join('') +
      feld('kalender.overhead.stundenTag', 'Stunden je Tag', 'zahl', { einheit: 'h', platzhalter: zeigWert(hole(P, 'kalender.stundenTag'), 'zahl') || '8' }) +
      '</div><p class="hinweis tt">Nur für den Stundensatz des indirekten Personals im Implementierungsteam; leer wie beim direkten Personal.</p></div></div>';
    return h;
  };
  AKTIONEN['lg-neu'] = function () {
    var i = $('#neu-lg'), lg = (i.value || '').trim();
    if (!lg) { melde('Bezeichnung der Lohngruppe eingeben, z. B. 6'); i.focus(); return; }
    if (S.P.lohn && S.P.lohn.tarif && S.P.lohn.tarif[lg] !== undefined) { melde('Lohngruppe ' + lg + ' gibt es schon'); return; }
    aendere(function (P) { setze(P, ['lohn', 'tarif', lg], 0); }, 'Lohngruppe ' + lg + ' angelegt');
  };
  AKTIONEN['lg-weg'] = function (t) {
    var lg = t.getAttribute('data-id'), n = (S.P.personal || []).filter(function (f) { return f.herkunft !== 'fremd' && String(f.lg) === lg; });
    if (n.length) { melde('Lohngruppe ' + lg + ' wird noch genutzt: ' + n.map(function (f) { return f.name; }).join(', ')); return; }
    aendere(function (P) { setze(P, ['lohn', 'tarif', lg], undefined); setze(P, ['lohn', 'steigerung', lg], undefined); }, 'Lohngruppe ' + lg + ' gelöscht');
  };

  // ───── Schichtmodelle ─────
  var TAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  // Zuschlagszonen als Muster (Klassen zone-1 … zone-6 im Stylesheet, zone-0 ohne Muster); Name und Zone stehen im Tooltip
  var ZONEN_MUSTER = 7;
  function zonenFarben() {
    var z = (S.P.schichtzonen || {}).zonen, namen = [], f = {};
    if (z) z.forEach(function (r) { r.forEach(function (x) { if (x && namen.indexOf(x) < 0) namen.push(x); }); });
    namen.forEach(function (n, i) { f[n] = 'zone-' + ((i + 1) % ZONEN_MUSTER); });
    return { namen: namen, farbe: f };
  }
  ANSICHTEN.schicht = function () {
    var P = S.P, R = ok() ? S.R : null, ms = P.schichtmodelle || [], zf = zonenFarben(), zonen = (P.schichtzonen || {}).zonen;
    var h = ansichtKopf(REG_BY.schicht, 'Belegte Stunden je Wochentag; daraus folgen Schichten, Leistungsstunden und der gewichtete Schichtzuschlag.',
      '<button type="button" class="btn" data-act="sm-neu">+ Schichtmodell</button>');
    if (!ms.length) return h + '<div class="card"><p class="leer-text">Noch kein Schichtmodell. Mit Planung kommen die Modelle aus der Betriebsplanung des Prozesszeitentools.</p></div>';
    ms.forEach(function (m, i) {
      var k = R && R.schicht[m.id], genutzt = (P.personal || []).filter(function (f) { return f.schichtmodell === m.id; }).map(function (f) { return f.name; });
      var raster = '<div class="raster" data-i="' + i + '" role="group" aria-label="Wochenraster ' + esc(m.name || m.id) + ' (Pfeiltasten, Leertaste schaltet um, Umschalt+Pfeil markiert)"><span></span>';
      for (var t = 0; t < 24; t++) raster += '<span class="rh">' + (t % 3 === 0 ? t : '') + '</span>';
      for (var d = 0; d < 7; d++) {
        raster += '<span class="rt">' + TAGE[d] + '</span>';
        for (var s = 0; s < 24; s++) {
          var v = m.belegung && m.belegung[d] ? +m.belegung[d][s] || 0 : 0, z = zonen && zonen[d] ? zonen[d][s] : null;
          var rf = S.rasterFokus && S.rasterFokus.i === i ? S.rasterFokus : { d: 0, s: 0 }, txt = TAGE[d] + ' ' + s + '–' + (s + 1) + ' Uhr' + (z ? ' · Zone ' + esc(z) : '');
          raster += '<span class="rc ' + (z ? zf.farbe[z] : 'zone-0') + (v >= 1 ? ' an' : v > 0 ? ' teil' : '') + '" id="rc-' + i + '-' + d + '-' + s + '" role="checkbox" aria-checked="' + (v >= 1 ? 'true' : v > 0 ? 'mixed' : 'false') + '" aria-label="' + txt + '" tabindex="' + (rf.d === d && rf.s === s ? 0 : -1) + '" data-d="' + d + '" data-s="' + s + '" title="' + txt + (v ? ' · belegt' + (v < 1 ? ' ' + zahl(v * 100, 0) + ' %' : '') : '') + '"></span>';
        }
      }
      raster += '</div>';
      h += '<div class="card"><div class="card-kopf"><h3>' + esc(m.name || m.id) + '</h3><div class="aktionen"><span class="dim">' + (genutzt.length ? 'genutzt von ' + esc(genutzt.join(', ')) : 'nicht genutzt') + '</span>' +
        '<button type="button" class="btn klein weg" data-act="sm-weg" data-i="' + i + '">Löschen</button></div></div>' +
        '<div class="zwei"><div>' + raster + '</div><div><div class="felder eng">' + feld(['schichtmodelle', i, 'name'], 'Bezeichnung', 'text') +
        feld(['schichtmodelle', i, 'wochenKorrektur'], 'Arbeitswochen von Hand', 'zahl', { platzhalter: k ? zahl(k.wochen, 1) : '', erkl: 'leer: Arbeitstage Kunde ÷ Betriebstage' }) + '</div>' +
        (k ? '<div class="kacheln" style="margin-top:10px">' +
          kachel('Stunden je Woche', zahl(k.stundenWoche, 1)) + kachel('Schichten je Woche', zahl(k.schichtenWoche, 0), 'je Tag ' + k.schichtenTag) +
          kachel('Arbeitswochen', zahl(k.wochen, 1), m.wochenKorrektur ? 'von Hand' : 'aus Kalender', !!k.warnung) + kachel('Leistungsstunden', zahl(k.leistungsstunden, 0), 'je Jahr') +
          kachel('Schichtzuschlag', pct(k.zuschlag, 2), 'gewichtet; steuerfrei ' + pct(k.steuerfrei, 2)) + kachel('Betriebstage', k.aktiveTage, 'je Woche') + '</div>' +
          (k.warnung ? '<p class="hinweis warn">' + esc(k.warnung) + '</p>' : '') : '') + '</div></div></div>';
    });
    if (zf.namen.length) {
      h += '<div class="card"><h3>Zuschlagszonen</h3><div class="zonen">' + zf.namen.map(function (n) {
        return '<label><i class="zf ' + zf.farbe[n] + '"></i>' + esc(n) + ' ' + eingabe(['schichtzonen', 'zuschlaege', n], 'pct', { label: 'Zuschlag Zone ' + n }) +
          ' <span class="dim">steuerfrei</span> ' + eingabe(['schichtzonen', 'steuerfrei', n], 'pct', { label: 'steuerfreier Satz Zone ' + n, platzhalter: '§3b' }) + '</label>';
      }).join('') + '</div><p class="hinweis tt">Die Zonen (Nacht, Sonntag, Feiertag …) liegen als Muster unter dem Raster; der Zuschlag je Zone gewichtet sich mit den belegten Stunden. ' +
        'Steuerfrei leer: je Stunde der kleinere Wert aus Zuschlag und Höchstsatz nach § 3b EStG (Nacht 20–6 Uhr 25 %, 0–4 Uhr 40 % bei Beginn vor 0 Uhr, Sonntag 50 %, Samstag 0 %); ein Wert übersteuert die Zone, z. B. wenn der Tarifvertrag die Nachtzeit anders legt.</p></div>';
    }
    return h;
  };
  function kachel(l, v, s, abw) { return '<div class="kachel' + (abw ? ' abw' : '') + '"><div class="kl">' + esc(l) + '</div><div class="kv">' + v + '</div>' + (s ? '<div class="ks">' + s + '</div>' : '') + '</div>'; }
  AKTIONEN['sm-neu'] = function () {
    aendere(function (P) {
      var ids = (P.schichtmodelle || []).map(function (m) { return m.id; }), n = 1; while (ids.indexOf('sm' + n) >= 0) n++;
      var b = []; for (var d = 0; d < 7; d++) { var r = []; for (var s = 0; s < 24; s++) r.push(d < 5 && s >= 6 && s < 14 ? 1 : 0); b.push(r); }
      (P.schichtmodelle = P.schichtmodelle || []).push({ id: 'sm' + n, name: 'MO-FR 1 (neu)', belegung: b });
    }, 'Schichtmodell angelegt');
  };
  AKTIONEN['sm-weg'] = function (t) {
    var i = +t.getAttribute('data-i'), m = S.P.schichtmodelle[i], n = (S.P.personal || []).filter(function (f) { return f.schichtmodell === m.id; });
    aendere(function (P) {
      P.personal && P.personal.forEach(function (f) { if (f.schichtmodell === m.id) delete f.schichtmodell; });
      P.schichtmodelle.splice(i, 1); if (!P.schichtmodelle.length) delete P.schichtmodelle;
    }, 'Schichtmodell ' + (m.name || m.id) + ' gelöscht');
    if (n.length) melde('Schichtmodell gelöscht; ohne Modell: ' + n.map(function (f) { return f.name; }).join(', '));
  };
  // Raster mit der Maus belegen: Klick schaltet um, Ziehen malt mit dem Wert der ersten Zelle
  var malen = null;
  document.addEventListener('pointerdown', function (e) {
    var c = e.target.closest('.raster .rc'); if (!c || e.button !== 0) return;
    e.preventDefault();
    malen = { i: +c.parentNode.getAttribute('data-i'), wert: c.classList.contains('an') ? 0 : 1, zellen: {} };
    male(c);
  });
  document.addEventListener('pointerover', function (e) { if (!malen) return; var c = e.target.closest('.raster .rc'); if (c && +c.parentNode.getAttribute('data-i') === malen.i) male(c); });
  document.addEventListener('pointerup', function () {
    if (!malen) return;
    var m = malen; malen = null;
    aendere(function (P) {
      var b = P.schichtmodelle[m.i].belegung;
      Object.keys(m.zellen).forEach(function (k) { var x = k.split(','); b[+x[0]][+x[1]] = m.wert; });
    }, 'Wochenraster geändert');
  });
  // Raster mit der Tastatur (U8): Pfeile bewegen, Pos1/Ende springen im Tag, Leertaste schaltet um, Umschalt+Pfeil markiert ein Rechteck,
  // das die Leertaste als Ganzes belegt (sind alle markierten Stunden belegt, werden sie frei). Ein Schritt im Verlauf je Leertaste.
  var rasterAnker = null;
  function rasterZelle(i, d, s) { return document.getElementById('rc-' + i + '-' + d + '-' + s); }
  function rasterOhneMarke(i) { $$('.raster[data-i="' + i + '"] .rc.mark').forEach(function (c) { c.classList.remove('mark'); }); }
  function rasterMarkierung(i, a, b) {
    var d0 = Math.min(a.d, b.d), d1 = Math.max(a.d, b.d), s0 = Math.min(a.s, b.s), s1 = Math.max(a.s, b.s), z = [];
    for (var d = d0; d <= d1; d++) for (var s = s0; s <= s1; s++) z.push([d, s]);
    rasterOhneMarke(i);
    z.forEach(function (x) { var c = rasterZelle(i, x[0], x[1]); if (c) c.classList.add('mark'); });
    return z;
  }
  document.addEventListener('keydown', function (e) {
    var c = e.target.closest && e.target.closest('.raster .rc'); if (!c || e.ctrlKey || e.metaKey || e.altKey) return;
    var i = +c.parentNode.getAttribute('data-i'), d = +c.getAttribute('data-d'), s = +c.getAttribute('data-s'), nd = d, ns = s;
    if (e.key === 'ArrowLeft') ns = Math.max(0, s - 1); else if (e.key === 'ArrowRight') ns = Math.min(23, s + 1);
    else if (e.key === 'ArrowUp') nd = Math.max(0, d - 1); else if (e.key === 'ArrowDown') nd = Math.min(6, d + 1);
    else if (e.key === 'Home') ns = 0; else if (e.key === 'End') ns = 23;
    else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      var z = rasterAnker && rasterAnker.i === i ? rasterMarkierung(i, rasterAnker, { d: d, s: s }) : [[d, s]];
      var alleAn = z.every(function (x) { var y = rasterZelle(i, x[0], x[1]); return y && y.classList.contains('an'); }), wert = alleAn ? 0 : 1;
      S.rasterFokus = { i: i, d: d, s: s }; rasterAnker = null;
      aendere(function (P) { var b = P.schichtmodelle[i].belegung; z.forEach(function (x) { b[x[0]][x[1]] = wert; }); },
        'Wochenraster: ' + (z.length === 1 ? TAGE[d] + ' ' + s + '–' + (s + 1) + ' Uhr' : z.length + ' Stunden') + (wert ? ' belegt' : ' frei'));
      return;
    } else if (e.key === 'Escape') { rasterAnker = null; rasterOhneMarke(i); return; }
    else return;
    e.preventDefault();
    if (e.shiftKey) { if (!rasterAnker || rasterAnker.i !== i) rasterAnker = { i: i, d: d, s: s }; }
    else rasterAnker = null;
    var n = rasterZelle(i, nd, ns); if (!n) return;
    c.tabIndex = -1; n.tabIndex = 0; n.focus(); S.rasterFokus = { i: i, d: nd, s: ns };
    if (rasterAnker) rasterMarkierung(i, rasterAnker, { d: nd, s: ns }); else rasterOhneMarke(i);
  });
  function male(c) { malen.zellen[c.getAttribute('data-d') + ',' + c.getAttribute('data-s')] = true; c.classList.toggle('an', malen.wert === 1); c.classList.remove('teil'); }
