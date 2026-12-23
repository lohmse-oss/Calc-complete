  /* Einmalige Kosten (Nr. 71): Aufteilung in Einmalpreis und Umlage, Kosten am Vertragsende, Unterdeckung bei Mindermengen. Dazu die
   * Kapitalbindung aus Zahlungszielen (Nr. 73). */
  function verrechnungFelder(pfad, V) {
    var t = V.verrechnung;
    return feld(pfad + '.verrechnung', 'Verrechnung', 'wahl', { werte: werteVon(TEXTE.verrechnung, K.VERRECHNUNG), leer: 'Einmalpreis (Standard)' }) +
      (t === 'kombination' ? feld(pfad + '.einmalAnteil', 'Anteil als Einmalpreis', 'pct') + anzeige('Umlage auf die laufenden Preise', istZahl(V.einmalAnteil) ? pct(1 - V.einmalAnteil) : '–') : '') +
      (t === 'keine' ? feld(pfad + '.begruendung', 'Begründung (Pflicht)', 'text', { breit: true }) : '');
  }
  function abschlussKarte(P) {
    var A = (P.implementierung || {}).abschluss || {}, L = A.posten || [];
    return '<div class="card" id="abschluss-karte"><div class="card-kopf"><h3>Kosten am Vertragsende</h3><div class="aktionen"><button type="button" class="btn klein" data-act="ab-neu">+ Posten</button></div></div>' +
      '<p class="hinweis tt" data-an="Kosten am Vertragsende">Rückbau, Räumung und Übergabe fallen im letzten Projektjahr an. Als Einmalpreis stehen sie am Ende der Laufzeit in Rechnung, als Umlage in den laufenden Preisen.</p>' +
      (L.length ? '<div class="tw"><table class="tb"><thead><tr><th>Bezeichnung</th><th class="z">Kosten</th><th><span class="sr-only">Aktion</span></th></tr></thead><tbody>' + L.map(function (x, k) {
        var b = ['implementierung', 'abschluss', 'posten', k];
        return '<tr><td>' + eingabe(b.concat('name'), 'text', { klasse: 'zelle', label: 'Bezeichnung' }) + '</td><td class="z">' + eingabe(b.concat('kosten'), 'euro', { klasse: 'zelle', dez: 0, label: 'Kosten' }) + '</td><td class="c"><button type="button" class="ib weg" data-act="ab-weg" data-k="' + k + '" aria-label="Posten löschen">✕</button></td></tr>';
      }).join('') + '</tbody></table></div><div class="felder" style="margin-top:10px">' + verrechnungFelder('implementierung.abschluss', A) + '</div>' : '<p class="leer-text">Keine Kosten am Vertragsende.</p>') + '</div>';
  }
  AKTIONEN['ab-neu'] = function () { aendere(function (P) { var I = P.implementierung = P.implementierung || {}, A = I.abschluss = I.abschluss || {}; (A.posten = A.posten || []).push({ name: 'Rückbau' }); }, 'Posten am Vertragsende angelegt'); };
  AKTIONEN['ab-weg'] = function (t) { var k = +t.getAttribute('data-k'); aendere(function (P) { var I = P.implementierung; I.abschluss.posten.splice(k, 1); if (!I.abschluss.posten.length) { delete I.abschluss; if (P.verteilung) delete P.verteilung.abschluss; } }, 'Posten am Vertragsende gelöscht'); };
  function deckungKarte(P, R) {
    var D = R ? GV.deckung(P, R) : null; if (!D || !D.betrag) return '';
    return '<div class="card" id="deckung-karte"><h3>Deckung der umgelegten Kosten</h3><p class="hinweis tt" data-an="Deckung der umgelegten Kosten">Umgelegte einmalige Kosten verdient der Preis nur mit der Planmenge. Bei weniger Menge fehlt der gezeigte Betrag.</p><div class="felder eng">' + anzeige('In den laufenden Preisen', euro(D.betrag)) +
      D.stufen.map(function (s) { return anzeige('Fehlt bei ' + pct(s.menge, 0) + ' der Menge', euro(s.unterdeckung)); }).join('') + (D.mindestmenge !== null ? anzeige('Fehlt bei Mindestmenge', '<span id="deckung-mind">' + euro(D.mindestmenge) + '</span>') : '') + '</div>' +
      '<div class="tw" style="margin-top:10px"><table class="tb"><thead><tr><th>Preisbaustein</th><th class="z">Umgelegt</th><th class="z">Je Einheit</th><th class="z">Planmenge</th></tr></thead><tbody>' + D.posten.map(function (e) { return '<tr><td class="name">' + esc(e.name) + '</td><td class="z">' + euro(e.betrag) + '</td><td class="z">' + euro(e.jeEinheit, 4) + '</td><td class="z">' + zahl(e.menge, 0) + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
  }
  function umlaufKarte(P, R) {
    var U = R && R.umlauf, h = '<div class="card" id="umlauf-karte"><h3>Zahlungsziele und Umlaufvermögen</h3><p class="hinweis tt" data-an="Zahlungsziele und Umlaufvermögen">Monatlich gerechnet: Rechnung am Monatsende, Zahlung nach dem Zahlungsziel; Lieferanten ebenso, Löhne sofort. Beträge ohne Umsatzsteuer. Projektierung und Anlauf werden nicht zusätzlich vorfinanziert. Die Zinsen sind kein Aufwand im EBITA.</p><div class="felder eng">' +
      feld('kapital.umlauf.zahlungsziel', 'Zahlungsziel Kunde', 'zahl', { einheit: 'Tage' }) + feld('kapital.umlauf.lieferantenziel', 'Zahlungsziel Lieferanten', 'zahl', { einheit: 'Tage' }) + feld('kapital.umlauf.imPreis', 'Preis', 'bool', { text: 'Zinsen in die Preise rechnen' }) + '</div>';
    if (!U) return h + '</div>';
    return h + '<div class="felder eng" style="margin-top:10px">' + anzeige('Höchste Forderung', euro(U.hoechsteForderung)) + anzeige('Zinsen über die Laufzeit', euro(U.zinsen, 0)) + anzeige('Wirkung auf den Preis', pct(R.laufzeitumsatz.angebot ? U.zinsen / R.laufzeitumsatz.angebot : 0, 2), { erkl: U.imPreis ? 'in den Preisen' : 'nicht in den Preisen' }) + '</div>' +
      '<div class="tw" style="margin-top:10px"><table class="tb"><thead><tr><th>Mittel je Monat</th>' + R.jahre.map(function (j) { return '<th class="z">' + j + '</th>'; }).join('') + '</tr></thead><tbody>' + [['forderungen', 'Forderungen'], ['verbindlichkeiten', 'Verbindlichkeiten'], ['gebunden', 'Gebundenes Kapital'], ['zinsen', 'Zinsen je Jahr']].map(function (z) {
        return '<tr><td>' + z[1] + '</td>' + R.jahre.map(function (j) { return '<td class="z">' + euro(U.jahr[j][z[0]]) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div></div>';
  }
  function einmaligPruefungen(P, R, add) {
    if (!R || R.gesperrt) return;
    var D = GV.deckung(P, R), U = R.umlauf;
    if (D.mindestmenge > 0.5) add('gelb', 'Bei der Mindestmenge fehlen ' + euro(D.mindestmenge) + ' der umgelegten einmaligen Kosten', 'impl', 'Regel', { feld: 'implementierung.verrechnung' });
    if (U && !U.zins) add('gelb', 'Zahlungsziele ohne kalkulatorischen Zins: Die Kapitalbindung kostet in der Rechnung nichts', 'capex', 'Regel', { feld: 'kapital.zins' });
    else if (U && !U.imPreis && U.zinsen > 0.5) add('gelb', 'Zinsen auf das Umlaufvermögen (' + euro(U.zinsen) + ') stehen nicht in den Preisen', 'capex', 'Regel', { feld: 'kapital.umlauf.imPreis', fix: { text: 'In die Preise rechnen', tu: function (Q) { Q.kapital.umlauf.imPreis = true; } } });
  }
