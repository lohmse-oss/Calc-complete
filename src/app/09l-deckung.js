  /* Deckung je Preisbaustein (Nr. 103), Personal und Kosten je Bereich (Nr. 105), Kennzahlen je Jahr und Prüfungen zum Angebot (Nr. 106).
   * Gerechnet in src/plan-guv.js. */
  var DECKUNG = {};
  function deckungDaten(P, R) {
    var key = JSON.stringify(P);
    if (DECKUNG.key !== key) DECKUNG = { key: key, d: GV.deckungBausteine(P, R, function (f) { return K.rechne(P, { mengen: f }); }) };
    return DECKUNG.d;
  }
  var DECKUNG_TEXT = 'Variable Kosten folgen der Menge, volle Kosten enthalten den Anteil der fixen. Ein Preis zwischen beiden lohnt nur für zusätzliche Menge auf vorhandener Kapazität. „Fehlt“: fixe Kosten, die bei weniger Menge aller Preisbausteine nicht verdient sind; eine Mindestmenge ist abgezogen. Preise je Monat, Jahr oder pauschal hängen nicht an der Menge.';
  function deckungTabelle() {
    var D = deckungDaten(S.P, S.R); if (!D.zeilen.length) return '';
    return '<div class="card" id="deckung-bausteine"><h3>Deckung je Preisbaustein</h3><p class="hinweis tt" data-an="Deckung je Preisbaustein">' + DECKUNG_TEXT + '</p><div class="tw"><table class="tb deckung"><thead><tr><th>Preisbaustein</th><th class="z">variable<br>Kosten</th><th class="z">volle<br>Kosten</th><th class="z" title="Preis ohne Verhandlungsaufschlag">Walkaway</th><th class="z">Preis</th><th class="z" title="Preis − variable Kosten je Einheit">Deckungs-<br>beitrag</th><th class="z" title="Anteil der Selbstkosten, der bei anderer Menge bleibt">Fix-<br>anteil</th>' +
      D.stufen.map(function (s) { return '<th class="z" title="Fixe Kosten, die bei dieser Menge nicht verdient sind">fehlt bei<br>' + pct(s.menge, 0) + '</th>'; }).join('') + '</tr></thead><tbody>' + D.zeilen.map(function (z) {
        var kt = ktVon(z.id), g = function (v, neg) { return '<td class="z' + (neg ? ' neg' : '') + '">' + euroPreis(v, kt) + '</td>'; };
        return '<tr><td class="name">' + esc(z.name) + '</td>' + g(z.variabel) + g(z.voll) + g(z.walkaway, z.walkaway < z.voll) + g(z.preis, z.preis < z.voll) + g(z.beitrag, z.beitrag < 0) + '<td class="z">' + pct(z.fixAnteil, 0) + '</td>' +
          D.stufen.map(function (s) { return '<td class="z">' + (z.nachMenge ? euro(z.fehlt[s.menge]) : '–') + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody><tfoot><tr><td colspan="7">Summe über die Laufzeit</td>' + D.stufen.map(function (s) { return '<td class="z">' + euro(s.fehlt) + '</td>'; }).join('') + '</tr></tfoot></table></div></div>';
  }
  // Hinweise nach Nr. 103; Schwellen sind Annahmen der Kalkulation
  var FIX_HOCH = 0.5, LAUFZEIT_KURZ = 36;
  // Menge bestimmt den Umsatz und nichts im Vertrag sichert die fixen Kosten
  function fixUngesichert(p) {
    var s = p.selbstkosten; if (p.auto || !p.imLaufzeitumsatz || ['stueck', 'stunde'].indexOf(p.art || 'stueck') < 0) return false;
    return s.gesamt > 0 && s.fix / s.gesamt > FIX_HOCH && !p.mindestmengen && !p.staffel && !(p.baender || []).length;
  }
  function deckungPruefung(P, R, add) {
    if (!R || R.gesperrt) return;
    var hoch = R.kostentraeger.filter(fixUngesichert);
    if (hoch.length) add('info', 'Überwiegend fixe Kosten ohne Mindestmenge oder Staffel: ' + namenKurz(hoch) + '. Bei weniger Menge fehlt Deckung', 'preisblatt', 'Regel', {});
    if (R.laufzeitMonate < LAUFZEIT_KURZ) kurzPruefung(P, R, add);
  }
  function kurzPruefung(P, R, add) {
    var n = (P.capex || []).filter(function (c) { return K.verwertungVon(c) !== 'weiter' && c.preis > 0; }).length, was = [];
    if (n) was.push(n + (n === 1 ? ' Investition' : ' Investitionen') + ' ohne Weiterverwendung');
    if (GV.deckung(P, R).betrag > 0.5) was.push('umgelegte einmalige Kosten');
    if (was.length) add('info', 'Kurze Laufzeit (' + zahl(R.laufzeitMonate, 0) + ' Monate): In dieser Zeit müssen verdient sein: ' + was.join(' und '), n ? 'capex' : 'impl', 'Regel', {});
  }
  function namenKurz(L) { return L.slice(0, 3).map(function (p) { return p.name; }).join(', ') + (L.length > 3 ? ' und ' + (L.length - 3) + ' weitere' : ''); }
  function angebotPruefung(P, R, add) {
    var bis = (P.zeitraum || {}).preiseBis, leer = ((P.risiko || {}).ereignisse || []).filter(ereignisLeer);
    if (bis && bis < heute()) add('gelb', 'Die Preise galten bis ' + datumDe(bis) + ': Frist verlängern oder Preise neu prüfen', 'projekt', 'Regel', { feld: 'zeitraum.preiseBis' });
    if (leer.length) add('gelb', 'Ereignis ohne Wirkung: ' + namenKurz(leer) + '. ' + (leer[0].wirkung === 'menge' || leer[0].wirkung === 'personal' ? 'Faktor' : leer[0].wirkung === 'malusAnteil' ? 'Anteil und Monate' : 'Betrag') + ' eintragen oder löschen', 'risiko', 'Regel', {});
  }

  // ───── Personal und Kosten je Bereich ─────
  function bereichKarte(P, R) {
    var B = R ? GV.bereiche(P, R) : []; if (!B.some(function (b) { return b.name; })) return '';
    var js = R.jahre, zelle = function (v) { return '<td class="z">' + v + '</td>'; };
    var zeilen = function (id, wert, letzte) { return B.map(function (b) { return '<tr data-bereich="' + esc(b.name) + '" data-wert="' + id + '"><td class="name">' + (b.name ? esc(b.name) : '<span class="dim">ohne Bereich</span>') + '</td>' + js.map(function (j) { return zelle(wert(b, j)); }).join('') + zelle(letzte(b)) + '</tr>'; }).join(''); };
    var summeFte = function (j) { return summe(B.map(function (b) { return b.fte[j] || 0; })); }, mittel = function (f) { return summe(js.map(function (j) { return f(j) * R.monate[j]; })) / (R.laufzeitMonate || 1); };
    var kopf = function (t, l) { return '<div class="tw"><table class="tb"><thead><tr><th>' + t + '</th>' + js.map(function (j) { return '<th class="z">' + j + '</th>'; }).join('') + '<th class="z">' + l + '</th></tr></thead><tbody>'; };
    return '<div class="card" id="bereich-karte"><h3>Personal und Kosten je Bereich</h3><p class="hinweis tt" data-an="Personal und Kosten je Bereich">Der Bereich kommt aus dem Prozesszeitentool; ein „Los oder Bereich“ an der Kostenposition geht vor. Arbeitet eine Funktion in mehreren Bereichen, teilen ihre Einsatzstunden. Selbstkosten ohne Umlagen, Risiko und Gewinn.</p>' +
      kopf('Brutto-FTE', 'Mittel') + zeilen('fte', function (b, j) { return zahl(b.fte[j] || 0, 1); }, function (b) { return zahl(mittel(function (j) { return b.fte[j] || 0; }), 1); }) + '</tbody><tfoot><tr><td>Summe</td>' + js.map(function (j) { return zelle(zahl(summeFte(j), 1)); }).join('') + zelle(zahl(mittel(summeFte), 1)) + '</tr></tfoot></table></div><div style="height:10px"></div>' +
      kopf('Selbstkosten', 'Laufzeit') + zeilen('kosten', function (b, j) { return euro(b.kosten[j] || 0); }, function (b) { return euro(b.summe); }) + '</tbody><tfoot><tr><td>Summe</td>' + js.map(function (j) { return zelle(euro(summe(B.map(function (b) { return b.kosten[j] || 0; })))); }).join('') + zelle(euro(summe(B.map(function (b) { return b.summe; })))) + '</tr></tfoot></table></div></div>';
  }

  // ───── Kennzahlen je Jahr ─────
  function kennzahlenKarte(P, R) {
    var Z = GV.kennzahlenJahre(P, R), js = R.jahre;
    var zeile = function (text, o, f, titel) { return '<tr><td' + (titel ? ' title="' + esc(titel) + '"' : '') + '>' + esc(text) + '</td>' + js.map(function (j) { return '<td class="z">' + (istZahl(o[j]) ? f(o[j]) : '–') + '</td>'; }).join('') + '</tr>'; };
    var kopf = function (t) { return '<div class="tw"><table class="tb"><thead><tr><th>' + t + '</th>' + js.map(function (j) { return '<th class="z">' + j + '</th>'; }).join('') + '</tr></thead><tbody>'; };
    return '<div class="card" id="kennzahlen-karte"><h3>Kennzahlen je Jahr</h3>' + kopf('Kennzahl') +
      zeile('Brutto-FTE', Z.fte, function (v) { return zahl(v, 1); }, 'direktes, indirektes und fremdes Personal; Fremdpersonal aus Einsatzstunden ÷ produktive Stunden je Kopf') +
      zeile('Fremdanteil', Z.fremdanteil, function (v) { return pct(v); }, 'Fremdpersonal und Fremdleistungen ÷ Selbstkosten') +
      zeile('Umlagen + Risiko + Gewinn', Z.aufschlag, function (v) { return euro(v); }, 'Umsatz − Selbstkosten ohne kalkulatorische Zinsen') + zeile('davon Anteil am Umsatz', Z.aufschlagAnteil, function (v) { return pct(v); }) + '</tbody></table></div>' +
      (Z.jeFte.length ? '<details class="rw"><summary>Einheiten je FTE und Jahr</summary>' + kopf('Preisbaustein') + Z.jeFte.map(function (p) { return zeile(p.name + (p.einheit ? ' (' + p.einheit + ')' : ''), p.je, function (v) { return zahl(v, 0); }, 'Menge ÷ FTE, die auf diesen Preisbaustein verteilt sind; angebrochene Jahre auf ein volles Jahr gerechnet'); }).join('') + '</tbody></table></div></details>' : '') + '</div>';
  }
