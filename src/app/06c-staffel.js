  /* Staffelpreis eines Preisbausteins (Nr. 77; gerechnet in src/staffel.js): Art, Bezugsperiode, Stufen und die Rechnung an jeder Grenze. */
  var STAFFEL_ART = { gesamt: 'Gesamtmenge', intervall: 'Intervall', grundpreis: 'Grundpreis und Staffel' }, STAFFEL_PERIODE = { jahr: 'je Jahr', monat: 'je Monat', laufzeit: 'über die Laufzeit' };
  var STAFFEL_ERKL = 'Gesamtmenge: Die erreichte Stufe gilt für die ganze Menge. Intervall: Jede Teilmenge kostet den Preis ihrer Stufe. Grundpreis und Staffel: fester Betrag je Bezugsperiode, dazu die ganze Menge zum Preis der erreichten Stufe.';
  function staffelText(S, kt) {
    var e = kt && kt.einheit ? ' ' + kt.einheit : '';
    return (S.art === 'grundpreis' ? 'Grundpreis ' + euro(S.grundpreis, 2) + ' ' + STAFFEL_PERIODE[S.periode || 'jahr'] + '; ' : '') +
      S.stufen.map(function (s) { return 'ab ' + zahl(s.ab, 0) + e + ' ' + euroPreis(s.preis, kt); }).join('; ');
  }
  function staffelStufen(b, S) {
    return '<div class="tw" style="margin-top:10px"><table class="tb"><thead><tr><th class="z" title="Die Menge an der Grenze gehört schon zur Stufe">ab Menge</th><th class="z">Preis je Einheit</th><th><span class="sr-only">Aktion</span></th></tr></thead><tbody>' + S.stufen.map(function (s, k) {
      return '<tr><td class="z">' + (k ? eingabe(b.concat('staffel', 'stufen', k, 'ab'), 'zahl', { klasse: 'zelle', label: 'Stufe ' + (k + 1) + ' ab Menge' }) : '0') + '</td><td class="z">' + eingabe(b.concat('staffel', 'stufen', k, 'preis'), 'euro', { klasse: 'zelle', label: 'Preis Stufe ' + (k + 1) }) + '</td>' +
        '<td class="c">' + (k ? '<button type="button" class="ib weg" data-act="staffel-stufe-weg" data-i="' + b[1] + '" data-k="' + k + '" aria-label="Stufe löschen">✕</button>' : '') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }
  function staffelGrenzen(S, kt) {
    var G = ST.grenzfaelle(S); if (!G.length) return '';
    var z = function (x) { return '<td class="z">' + euro(x.betrag) + '</td>'; };
    return '<h4 style="margin-top:12px">Rechnung an den Grenzen</h4><div class="tw"><table class="tb" id="st-grenzen"><thead><tr><th class="z">Grenze</th><th class="z">knapp darunter</th><th class="z">genau darauf</th><th class="z">knapp darüber</th><th>Hinweis</th></tr></thead><tbody>' + G.map(function (g) {
      return '<tr><td class="z">' + zahl(g.ab, 0) + '</td>' + z(g.unter) + z(g.auf) + z(g.ueber) + '<td>' + (g.sprung ? '<span class="chip gelb" title="Mit einer Einheit mehr zahlt der Kunde weniger, weil der niedrigere Preis für die ganze Menge gilt">Rechnung fällt um ' + euro(-g.sprung) + '</span>' : '') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }
  function staffelJahre(kt) {
    var S = kt && kt.staffel; if (!S) return '';
    return '<div class="kacheln" style="margin-top:12px">' + jahre().map(function (j) { return kachel(String(j), euro(S.je[j].umsatz), zahl(kt.mengen[j], 0) + ' · im Mittel ' + euroPreis(kt.preise[j], kt) + ' · Stufe ' + (S.je[j].stufe + 1)); }).join('') + '</div>';
  }
  function staffelBox(p, i, kt) {
    if (!zeige('staffel')) return '';
    var S = p.staffel, b = ['preise', i], h = '<h3 style="margin-top:14px">Staffelpreis' + lightMarke('staffel') + '</h3>';
    if (!S) return h + '<p class="hinweis tt" data-an="Staffelpreis">' + STAFFEL_ERKL + ' Einen kostendeckenden Vorschlag rechnet ' + schritt('vorschlaege') + '.</p><button type="button" class="btn klein" data-act="staffel-neu" data-i="' + i + '">+ Staffel</button>';
    var gut = !ST.pruefe(S).length;
    return h + '<div class="felder eng">' + feld(b.concat('staffel', 'art'), 'Art der Staffel', 'wahl', { werte: werteVon(STAFFEL_ART), leer: false, nach: 'staffelArt', erkl: STAFFEL_ERKL }) +
      feld(b.concat('staffel', 'periode'), 'Bezugsperiode', 'wahl', { werte: werteVon(STAFFEL_PERIODE), leer: false, erkl: 'Grenzen und Grundpreis gelten je voller Periode; angebrochene Jahre und Monate zählen anteilig. Je Monat gilt das Saisonprofil, ohne Profil gleichmäßig.' }) +
      (S.art === 'grundpreis' ? feld(b.concat('staffel', 'grundpreis'), 'Grundpreis', 'euro', { dez: 2 }) : '') + '</div>' + staffelStufen(b, S) +
      '<div class="aktionen" style="margin-top:8px"><button type="button" class="btn klein" data-act="staffel-stufe" data-i="' + i + '">+ Stufe</button> <button type="button" class="btn klein weg" data-act="staffel-weg" data-i="' + i + '">Staffel entfernen</button></div>' +
      (gut ? staffelGrenzen(S, kt) + staffelJahre(kt) : '');
  }
  AKTIONEN['staffel-neu'] = function (t) {
    var i = +t.getAttribute('data-i'), kt = ktVon(S.P.preise[i].id), pr = kt && istZahl(kt.preis) ? kt.preis : 0;
    aendere(function (P) { var p = P.preise[i]; if (istZahl(p.preisVonHand)) pr = p.preisVonHand; delete p.preisVonHand; delete p.bezug; p.staffel = { art: 'gesamt', periode: 'jahr', stufen: [{ ab: 0, preis: pr }] }; }, 'Staffel angelegt');
  };
  AKTIONEN['staffel-weg'] = function (t) { var i = +t.getAttribute('data-i'); aendere(function (P) { delete P.preise[i].staffel; }, 'Staffel entfernt'); };
  AKTIONEN['staffel-stufe'] = function (t) {
    var i = +t.getAttribute('data-i');
    aendere(function (P) { var L = P.preise[i].staffel.stufen, l = L[L.length - 1], m = ktVon(P.preise[i].id), basis = m && m.menge ? Math.round(m.menge / jahre().length) : 1000; L.push({ ab: l.ab ? Math.round(l.ab * 1.2) : basis, preis: l.preis }); }, 'Stufe angelegt');
  };
  AKTIONEN['staffel-stufe-weg'] = function (t) { var i = +t.getAttribute('data-i'), k = +t.getAttribute('data-k'); aendere(function (P) { P.preise[i].staffel.stufen.splice(k, 1); }, 'Stufe gelöscht'); };
  NACH_AENDERUNG.staffelArt = function (P, p, v) { var s = hole(P, pfad(p).slice(0, -1)); if (v !== 'grundpreis') delete s.grundpreis; else if (!istZahl(s.grundpreis)) s.grundpreis = 0; };
