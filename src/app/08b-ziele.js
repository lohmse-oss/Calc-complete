  /* Zielvorgaben des Kunden mit Rückrechnung (Nr. 70), Vorschlag der NL-Umlage (Nr. 72), gleich verteilte Kosten als Prüfung (Nr. 68);
   * gerechnet in src/ziele.js. Eine Zielvorgabe ändert keinen Preis: Der Angebotspreis bleibt die Kalkulation oder ein Preis von Hand. */
  var ZIEL_ART = { budget: 'Gesamtbudget', obergrenze: 'Preisobergrenze', einzelpreis: 'Einzelpreis' }, ZIEL_HER = { ausschreibung: 'Ausschreibung', kunde: 'Aussage des Kunden', annahme: 'Annahme' };
  function zielZeile(v, i) {
    var b = ['zielvorgaben', i], bud = v.art === 'budget', pb = (S.P.preise || []).map(function (p) { return [p.id, p.name || p.id]; });
    return '<tr><td>' + eingabe(b.concat('art'), 'wahl', { klasse: 'zelle', werte: werteVon(ZIEL_ART), leer: false, label: 'Art der Vorgabe' }) + '</td><td>' + (bud ? eingabe(b.concat('zeitraum'), 'wahl', { klasse: 'zelle', werte: [['laufzeit', 'über die Laufzeit'], ['jahr', 'je Jahr']], leer: false, label: 'Zeitraum' })
      : eingabe(b.concat('preisbaustein'), 'wahl', { klasse: 'zelle', werte: pb, leer: 'wählen', label: 'Preisbaustein' })) + '</td><td class="z">' + eingabe(b.concat('wert'), 'euro', { klasse: 'zelle', label: 'Wert' }) + '</td><td>' +
      eingabe(b.concat('herkunft'), 'wahl', { klasse: 'zelle', werte: werteVon(ZIEL_HER), leer: 'wählen', label: 'Herkunft' }) + '</td><td>' + eingabe(b.concat('quelle'), 'text', { klasse: 'zelle', label: 'Quelle', platzhalter: v.herkunft === 'annahme' ? 'Begründung' : 'Fundstelle' }) + '</td>' +
      '<td class="c"><button type="button" class="ib weg" data-act="ziel-weg" data-k="' + i + '" aria-label="Zielvorgabe löschen">✕</button></td></tr>';
  }
  function zielErgebnis(D) {
    var kopf = '<tr><th>Vorgabe</th><th class="z">Zielumsatz</th><th class="z">Lücke Umsatz</th><th class="z">Lücke GP</th><th class="z">Lücke EBITA</th><th class="z">GP-Marge</th><th class="z">EBITA-Marge</th><th class="z" title="Um diesen Betrag müssten die Selbstkosten sinken, damit die heutige EBITA-Marge bleibt">Kostenziel</th></tr>';
    var zeile = function (t, z) { return '<tr' + (z === D.gesamt ? ' class="sum" id="ziel-gesamt"' : '') + '><td class="name">' + t + '</td><td class="z">' + euro(z.umsatz) + '</td><td class="z">' + euroVz(z.luecke) + '</td><td class="z">' + euroVz(z.lueckeGp) + '</td><td class="z">' + euroVz(z.lueckeEbita) + '</td><td class="z">' + pct(z.gpMarge) + '</td><td class="z">' + pct(z.marge) + '</td><td class="z">' + (z.kostenziel ? euroVz(z.kostenziel) : '–') + '</td></tr>'; };
    return '<div class="card"><h3>Lücke zum Angebot</h3><div class="tw"><table class="tb"><thead>' + kopf + '</thead><tbody>' + D.zeilen.map(function (z) { return zeile(esc(ZIEL_ART[z.art]) + (z.art === 'budget' ? ' <span class="dim">' + pct(z.faktor - 1) + '</span>' : ': <span title="' + esc(z.name) + '">' + esc(z.name) + '</span>'), z); }).join('') + (D.zeilen.length > 1 ? zeile('Alle zusammen', D.gesamt) : '') +
      '</tbody></table></div><p class="hinweis tt" data-an="Lücke zum Angebot">Mengen und Kosten bleiben, nur die Preise folgen der Vorgabe; die Umlagen rechnen vom niedrigeren Umsatz. Zusammen gelten zuerst Einzelpreise und Obergrenzen, ein Budget senkt dann die übrigen Preise anteilig.</p>' + (D.gesamt.offen > 0.5 ? '<p class="hinweis red">Die festen Einzelpreise liegen allein schon ' + euro(D.gesamt.offen) + ' über dem Budget.</p>' : '') + '</div>' +
      '<div class="card"><h3>Zielpreise</h3><div class="tw"><table class="tb"><thead><tr><th>Preisbaustein</th><th class="z">kalkuliert</th><th class="z">Angebot</th><th class="z">Zielpreis</th><th class="z">Abstand</th></tr></thead><tbody>' + D.preise.map(function (p) {
        return '<tr><td class="name">' + esc(p.name) + '</td><td class="z">' + euroPreis(p.kalkuliert, p) + '</td><td class="z">' + euroPreis(p.angebot, p) + '</td><td class="z"><b>' + euroPreis(p.ziel, p) + '</b></td><td class="z">' + (p.angebot ? pct(p.ziel / p.angebot - 1) : '–') + '</td></tr>';
      }).join('') + '</tbody></table></div><p class="hinweis tt" data-an="Zielpreise">Der Angebotspreis bleibt, wie er ist. Wer den Zielpreis anbieten will, trägt ihn mit Begründung als Preis von Hand ein; die Freigabestufe folgt daraus.</p></div>';
  }
  ANSICHTEN.ziele = function () {
    var L = S.P.zielvorgaben || [], h = ansichtKopf(REG_BY.ziele, 'Budget, Preisobergrenzen und vorgegebene Preise des Kunden gegen das Angebot halten.');
    h += '<div class="card"><div class="card-kopf"><h3>Zielvorgaben</h3><div class="aktionen"><button type="button" class="btn klein" data-act="ziel-neu">+ Zielvorgabe</button></div></div>' + (L.length ? '<div class="tw"><table class="tb"><thead><tr><th>Art</th><th>Bezug</th><th class="z">Wert</th><th>Herkunft</th><th>Quelle</th><th><span class="sr-only">Aktion</span></th></tr></thead><tbody>' + L.map(zielZeile).join('') + '</tbody></table></div>'
      : '<p class="leer-text">Keine Zielvorgabe erfasst.</p>') + '</div>';
    if (!L.length) return h;
    if (!ok()) return h + '<div class="card"><p class="leer-text">Rechnung gesperrt, siehe Prüfungen.</p></div>';
    var D = ZI.ziele(S.P, S.R);
    return h + (D.zeilen.length ? zielErgebnis(D) : '');
  };
  AKTIONEN['ziel-neu'] = function () { aendere(function (P) { var L = P.zielvorgaben = P.zielvorgaben || [], n = 1; while (L.some(function (v) { return v.id === 'ziel-' + n; })) n++; L.push({ id: 'ziel-' + n, art: 'budget' }); }, 'Zielvorgabe angelegt'); };
  AKTIONEN['ziel-weg'] = function (t) { var k = +t.getAttribute('data-k'); aendere(function (P) { P.zielvorgaben.splice(k, 1); if (!P.zielvorgaben.length) delete P.zielvorgaben; }, 'Zielvorgabe gelöscht'); };
  function zielPruefungen(P, R, add) {
    (P.zielvorgaben || []).forEach(function (v, i) {
      var n = 'Zielvorgabe ' + (ZIEL_ART[v.art] || i + 1), wo = { feld: 'zielvorgaben.' + i + '.' };
      if (!istZahl(v.wert)) add('gelb', n + ' ohne Wert', 'ziele', 'Regel', { feld: wo.feld + 'wert' });
      else if (v.art !== 'budget' && !v.preisbaustein) add('gelb', n + ' ohne Preisbaustein', 'ziele', 'Regel', { feld: wo.feld + 'preisbaustein' });
      if (!v.herkunft) add('gelb', n + ' ohne Herkunft', 'ziele', 'Regel', { feld: wo.feld + 'herkunft' });
      else if (v.herkunft === 'annahme' && !hatWert(v.quelle)) add('gelb', n + ' ist eine Annahme ohne Begründung', 'ziele', 'Regel', { feld: wo.feld + 'quelle' });
    });
    if (!R || R.gesperrt) return;
    ZI.ziele(P, R).zeilen.forEach(function (z) { if (z.luecke < -0.5) add('info', 'Angebot über der Zielvorgabe ' + (z.art === 'budget' ? ZIEL_ART.budget : ZIEL_ART[z.art] + ' ' + z.name) + ': ' + euro(-z.luecke), 'ziele', 'Regel', {}); });
    ZI.gleichverteilt(P, R).forEach(function (x) {
      add('gelb', 'Gleich verteilt: ' + x.name + ' (' + euro(x.kosten) + ', ' + pct(x.anteil, 0) + ' der Selbstkosten) geht zu gleichen Teilen auf ' + x.ziele + ' Preisbausteine; Verursachung prüfen', 'verteilung', 'Regel', { feld: 'verteilung.' + x.id + '.anteile', sel: x.id });
    });
    if (vtLagerLeiste()) add('gelb', 'Lagerkosten ohne eigenen Preisbaustein: Miete, Regale und Stapler verteilen sich auf andere Leistungen', 'verteilung', 'Regel', {});
  }

  // ───── Umlage der Niederlassung ─────
  function nlKarte(P, R) {
    var D = R ? ZI.nlVorschlag(P, R) : null, jetzt = ((P.saetze || {}).standard || {}).nl;
    var h = '<div class="card" id="nl-karte"><h3>Umlage Niederlassung</h3><p class="hinweis tt" data-an="Umlage Niederlassung">Vorschlag = (lokale Managementkosten − direkt kalkulierte indirekte Personalkosten) ÷ geplanter Umsatz der Niederlassung. Was diese Kalkulation schon trägt, zählt so nicht doppelt. Beide Beträge liefert die Niederlassung.</p><div class="felder eng">' +
      feld('nlVorschlag.managementkosten', 'Managementkosten je Jahr', 'euro', { dez: 0 }) + feld('nlVorschlag.umsatz', 'Geplanter Umsatz je Jahr', 'euro', { dez: 0 }) +
      feld('nlVorschlag.overhead', 'Davon hier kalkuliert je Jahr', 'euro', { dez: 0, platzhalter: D ? zahl(D.overheadGerechnet, 0) : '', erkl: 'leer: die ganzen indirekten Personalkosten dieser Kalkulation; kleiner, wenn nur ein Teil in den Managementkosten steckt' }) + '</div>' + infoFelder('nl', feld('nlVorschlag.quelle', 'Quelle und Stand', 'text', { breit: true }));
    if (D && D.satz !== null) h += '<p class="nl-weg">(' + euro(D.managementkosten) + ' − ' + euro(D.overhead) + ') ÷ ' + euro(D.umsatz) + ' = <b>' + pct(D.satz, 2) + '</b>' +
      (Math.abs((jetzt || 0) - D.satz) < 5e-5 ? ' <span class="chip ok">angesetzt</span>' : ' <button type="button" class="btn klein" data-act="nl-setzen">Als Standardsatz ansetzen</button> <span class="dim">heute ' + pct(jetzt || 0, 2) + '</span>') + '</p>';
    return h + '</div>';
  }
  AKTIONEN['nl-setzen'] = function () { var D = ZI.nlVorschlag(S.P, S.R); aendere(function (P) { setze(P, 'saetze.standard.nl', D.satz); }, 'Umlage Niederlassung ' + pct(D.satz, 2) + ' angesetzt'); };
