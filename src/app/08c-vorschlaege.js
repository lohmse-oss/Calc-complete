  /* Vorschläge zur Preisgestaltung (Nr. 78 und 79; gerechnet in src/preisvorschlag.js): Preisstruktur, Jahrespreise, Rundung, Staffeln.
   * Übernommen wird nur, was der Anwender wählt; jede Übernahme ist ein Schritt im Verlauf. */
  function gpZelle(s) { return '<td class="z">' + euroVz(s.dGp) + '</td><td class="z">' + pct(s.gpMarge) + (s.haeltMindest ? '' : ' <span class="chip rot" title="unter der Mindest-GP-Marge ' + pct(S.P.gpMindest) + '">unter Minimum</span>') + '</td>'; }

  function vsStruktur() {
    var D = PG.struktur(S.P, S.R), neu = D.zeilen.filter(function (z) { return z.geaendert; }).length, s = D.stand;
    var h = '<div class="card" id="vs-struktur"><div class="card-kopf"><h3>Preisstruktur</h3><div class="aktionen">' + (neu ? '<button type="button" class="btn klein" data-act="vs-struktur">Vorschlag übernehmen</button>' : '<span class="chip ok">keine Änderung nötig</span>') + '</div></div>' +
      '<p class="hinweis tt" data-an="Preisstruktur">Ziel ist der kalkulierte Umsatz, höchstens das Budget des Kunden. Vorgegebene Preise, Preise von Hand und Staffeln bleiben, Obergrenzen gelten; was dadurch fehlt, tragen die übrigen Preise im Verhältnis ihres Umsatzes. Übernommen werden Preise von Hand mit Begründung.</p>';
    h += '<div class="tw"><table class="tb"><thead><tr><th>Preisbaustein</th><th class="z">Preis heute</th><th class="z">Vorschlag</th><th class="z">Änderung</th><th>Grund</th></tr></thead><tbody>' + D.zeilen.map(function (z) {
      return '<tr><td class="name">' + esc(z.name) + '</td><td class="z">' + euroPreis(z.heute, z) + '</td><td class="z">' + (z.geaendert ? '<b>' + euroPreis(z.vorschlag, z) + '</b>' : euroPreis(z.vorschlag, z)) + '</td><td class="z">' + (z.geaendert && z.heute ? vorz(z.vorschlag / z.heute - 1) : '–') + '</td><td>' + esc(z.grund) + '</td></tr>';
    }).join('') + '</tbody></table></div><div class="kacheln" style="margin-top:12px">' + kachel('Zielumsatz', euro(D.ziel), D.budget === null ? 'kalkuliert' : 'Budget ' + euro(D.budget)) + kachel('Umsatz mit Vorschlag', euro(s.umsatz), euroVz(s.dUmsatz) + ' zu heute') +
      kachel('Gross Profit', euro(s.gp), euroVz(s.dGp) + ' zu heute') + kachel('GP-Marge', pct(s.gpMarge), istZahl(S.P.gpMindest) ? (s.haeltMindest ? 'Minimum ' + pct(S.P.gpMindest) + ' gehalten' : 'unter Minimum ' + pct(S.P.gpMindest)) : 'Minimum nicht eingetragen', !s.haeltMindest) + '</div>';
    if (D.ueberBudget > 0.5) h += '<p class="hinweis red">Die festen Preise liegen ' + euro(D.ueberBudget) + ' über dem Budget.</p>';
    else if (D.fehlt > Math.max(50, D.ziel * 0.001)) h += '<p class="hinweis red">Alle Preise stehen an ihrer Obergrenze oder sind fest: ' + euro(D.fehlt) + ' Umsatz fehlen.</p>';
    if (!s.haeltMindest && D.umsatzMindestGp !== null) h += '<p class="hinweis red">Für die Mindest-GP-Marge sind bei heutigen Kosten ' + euro(D.umsatzMindestGp) + ' Umsatz nötig.</p>';
    return h + '</div>';
  }
  AKTIONEN['vs-struktur'] = function () {
    var D = PG.struktur(S.P, S.R);
    aendere(function (P) {
      D.zeilen.forEach(function (z) {
        var p = z.geaendert && (P.preise || []).filter(function (x) { return x.id === z.id; })[0]; if (!p) return;
        var w = PG.einWert(z.preise, S.R.jahre); p.preisVonHand = w === null ? z.preise : w;
        p.begruendung = 'Vorschlag Preisstruktur: ' + z.grund; delete p.staffel;
      });
    }, 'Vorschlag zur Preisstruktur übernommen');
  };

  function vsJahre() {
    var L = PG.jahrespreise(S.P), js = S.R.jahre;
    return '<div class="card" id="vs-jahre"><h3>Jahrespreise</h3><p class="hinweis tt" data-an="Jahrespreise">Dieselbe Kalkulation mit jeder Preisregel. Die GP-Marge je Jahr zeigt, in welchem Jahr ein Preis die gestiegenen Kosten nicht mehr trägt. Wählen setzt die Preisregel des Angebots und entfernt abweichende Regeln einzelner Preisbausteine.</p>' +
      '<div class="tw"><table class="tb"><thead><tr><th>Preisregel</th><th class="z">Umsatz</th><th class="z">Gross Profit</th><th class="z">GP-Marge</th>' + js.map(function (j) { return '<th class="z">' + j + '</th>'; }).join('') + '<th><span class="sr-only">Aktion</span></th></tr></thead><tbody>' + L.map(function (x) {
        return '<tr><td class="name">' + esc(TEXTE.regel[x.regel]) + '</td><td class="z">' + euro(x.umsatz) + '</td><td class="z">' + euro(x.gp) + '</td><td class="z">' + pct(x.gpMarge) + '</td>' + js.map(function (j) { return '<td class="z' + (j === x.schwach ? ' neg' : '') + '"' + (j === x.schwach ? ' title="schwächstes Jahr"' : '') + '>' + pct(x.je[j]) + '</td>'; }).join('') +
          '<td class="c">' + (x.aktuell ? '<span class="chip ok">gewählt</span>' : '<button type="button" class="btn klein" data-act="vs-regel" data-r="' + x.regel + '">Wählen</button>') + '</td></tr>';
      }).join('') + '</tbody></table></div></div>';
  }
  AKTIONEN['vs-regel'] = function (t) { var r = t.getAttribute('data-r'); aendere(function (P) { P.preisregel = r; (P.preise || []).forEach(function (p) { delete p.preisregel; }); }, 'Preisregel ' + TEXTE.regel[r]); };

  function rundungText(w, p) { return euro(w.preis, w.stellen) + (w.aktuell ? ' · heute' : ' · Umsatz ' + euroVz(w.dUmsatz) + ' · GP ' + euroVz(w.dGp)) + (w.haeltMindest ? '' : ' · unter Mindest-GP'); }
  function vsRundung() {
    var L = PG.rundungen(S.P, S.R);
    return '<div class="card" id="vs-rundung"><h3>Rundung</h3><p class="hinweis tt" data-an="Rundung">Zulässig sind so viele Nachkommastellen, wie der Kunde vorgibt (Projekt oder Preisbaustein), ohne Vorgabe bis zu vier. Preise über einer Obergrenze des Kunden fehlen in der Liste. Die Wirkung gilt für die Planmenge der Laufzeit.</p>' +
      '<div class="felder eng">' + feld('nachkommastellen', 'Nachkommastellen des Kunden', 'ganz', { platzhalter: 'keine Vorgabe', erkl: 'gilt für alle Preisbausteine ohne eigene Angabe' }) + '</div>' +
      (L.length ? '<div class="tw" style="margin-top:10px"><table class="tb"><thead><tr><th>Preisbaustein</th><th class="z">ungerundet</th><th>Preis, Wirkung auf Umsatz und GP</th></tr></thead><tbody>' + L.map(function (x) {
        var kt = ktVon(x.id), an = x.wahl.filter(function (w) { return w.aktuell; })[0], roh = S.R.jahre.map(function (j) { return kt.preiseRoh[j]; }).filter(istZahl)[0];
        return '<tr><td class="name">' + esc(x.name) + '</td><td class="z">' + euro(roh, Math.max(4, kt.stellen + 2)) + '</td><td>' + (x.wahl.length ? '' : '<span class="chip gelb" title="Keine zulässige Rundung bleibt unter der Obergrenze des Kunden; siehe Preisstruktur">über der Obergrenze</span></td></tr>') + (!x.wahl.length ? '' : '<select class="zelle" style="max-width:420px" data-rundung="' + esc(x.id) + '" aria-label="Rundung ' + esc(x.name) + '">' + (an ? '' : '<option value="" selected>heute ' + euroPreis(kt.preis, kt) + '</option>') +
          x.wahl.map(function (w) { return '<option value="' + w.stellen + '|' + (w.rundung || '') + '"' + (w === an ? ' selected' : '') + '>' + esc(rundungText(w, kt)) + '</option>'; }).join('') + '</select></td></tr>');
      }).join('') + '</tbody></table></div>' : '<p class="leer-text">Alle Preise sind fest vorgegeben.</p>') + '</div>';
  }
  document.addEventListener('change', function (e) {
    var id = e.target.getAttribute && e.target.getAttribute('data-rundung'), v = id && e.target.value.split('|'); if (!id || !v[0]) return;
    aendere(function (P) { var p = P.preise.filter(function (x) { return x.id === id; })[0]; p.nachkommastellen = +v[0]; if (v[1]) p.rundung = v[1]; else delete p.rundung; }, 'Rundung geändert');
  });

  // Staffel: ein Vorschlag je Art, erst auf Knopfdruck gerechnet (viele Rechnungen des Kerns)
  function vsStaffelBausteine() { return S.R.kostentraeger.filter(function (p) { return p.imLaufzeitumsatz && !p.auto && p.menge > 0 && (p.art === 'stueck' || p.art === 'stunde'); }); }
  function vsMengen(L, W) {
    var f = W[0].map(function (x) { return x.faktor; });
    return '<div class="tw" style="margin-top:10px"><table class="tb"><thead><tr><th>Umsatz und GP-Marge bei Menge</th>' + f.map(function (x) { return '<th class="z">' + pct(x, 0) + '</th>'; }).join('') + '<th><span class="sr-only">Aktion</span></th></tr></thead><tbody>' + L.map(function (x, k) {
      return '<tr data-st-art="' + (x.art || 'heute') + '"><td class="name"' + (x.D ? ' title="' + esc(staffelText(x.D.staffel, x.kt)) + '"' : '') + '>' + esc(x.art ? STAFFEL_ART[x.art] : 'Preis heute') + '</td>' + W[k].map(function (w) { return '<td class="z">' + euroK(w.umsatz) + ' <span class="dim' + (w.haeltMindest ? '' : ' neg') + '">' + pct(w.gpMarge) + '</span></td>'; }).join('') +
        '<td class="c">' + (x.D ? '<button type="button" class="btn klein" data-act="vs-staffel-nimm" data-art="' + x.art + '">Übernehmen</button>' : '') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }
  function vsStaffelErgebnis(V) {
    var kt = ktVon(V.id); if (!kt || V.akte !== JSON.stringify(S.P)) return '<p class="hinweis">Die Kalkulation hat sich geändert; bitte neu rechnen.</p>';
    var L = [{ kt: kt }].concat(V.L.map(function (x) { return { art: x.art, D: x.D, kt: kt }; }));
    return '<div class="tw" style="margin-top:10px"><table class="tb"><thead><tr><th style="width:190px">Art</th><th>Stufen</th><th class="z" title="Unter dieser Menge je Bezugsperiode deckt die Staffel die Kosten nicht; Mindestmenge vereinbaren">deckt ab</th></tr></thead><tbody>' + V.L.map(function (x) {
      return '<tr><td><b>' + STAFFEL_ART[x.art] + '</b>' + '</td><td title="' + esc(staffelText(x.D.staffel, kt)) + '">' + esc(staffelText(x.D.staffel, kt)) + (x.D.ueberVorgabe !== null ? ' <span class="chip rot">über der Vorgabe ' + euroPreis(x.D.ueberVorgabe, kt) + '</span>' : '') + '</td><td class="z">' + zahl(x.D.mindestmenge, 0) + '</td></tr>';
    }).join('') + '</tbody></table></div>' + vsMengen(L, V.W);
  }
  function vsStaffel() {
    var L = vsStaffelBausteine(), V = S.vsStaffel, o = S.vsWahl = S.vsWahl || {}; if (!L.length) return '';
    if (!L.some(function (p) { return p.id === o.id; })) o.id = L[0].id;
    var wahl = function (k, werte, an) { return '<select data-vs-wahl="' + k + '" id="vs-' + k + '">' + werte.map(function (w) { return '<option value="' + esc(w[0]) + '"' + (w[0] === an ? ' selected' : '') + '>' + esc(w[1]) + '</option>'; }).join('') + '</select>'; };
    return '<div class="card" id="vs-staffel"><div class="card-kopf"><h3>Staffeln</h3><div class="aktionen"><button type="button" class="btn klein" data-act="vs-staffel">Vorschläge rechnen</button></div></div>' +
      '<p class="hinweis tt" data-an="Staffeln">Je Art eine Staffel, die in jeder Stufe die Kosten mit Zuschlägen deckt, auch direkt hinter einer Sprungstelle; Preise je Intervall nur, solange der günstigere Preis darüber die Kosten noch trägt. Grenzen: die vorhandenen des Preisbausteins, sonst 90 % und 110 % der Planmenge. Die Kostenverteilung bleibt unverändert.</p><div class="felder eng"><div class="feld"><label for="vs-id">Preisbaustein</label>' +
      wahl('id', L.map(function (p) { return [p.id, p.name]; }), o.id) + '</div><div class="feld"><label for="vs-periode">Bezugsperiode</label>' + wahl('periode', werteVon(STAFFEL_PERIODE), o.periode || 'jahr') + '</div></div>' + (V && V.id === o.id ? vsStaffelErgebnis(V) : '') + '</div>';
  }
  document.addEventListener('change', function (e) { var k = e.target.getAttribute && e.target.getAttribute('data-vs-wahl'); if (k) { S.vsWahl[k] = e.target.value; S.vsStaffel = null; zeichne(); } });
  AKTIONEN['vs-staffel'] = function () {
    var o = S.vsWahl, p = S.P.preise.filter(function (x) { return x.id === o.id; })[0], alt = p.staffel && (p.staffel.periode || 'jahr') === (o.periode || 'jahr') ? p.staffel.stufen.slice(1).map(function (s) { return s.ab; }) : null;
    var L = K.STAFFEL_ARTEN.map(function (art) { return { art: art, D: PG.staffel(S.P, S.R, o.id, { art: art, periode: o.periode, grenzen: alt }) }; }).filter(function (x) { return x.D; });
    S.vsStaffel = { id: o.id, akte: JSON.stringify(S.P), L: L, W: [PG.mengenwirkung(S.P, S.R, o.id, p.staffel || null)].concat(L.map(function (x) { return PG.mengenwirkung(S.P, S.R, o.id, x.D.staffel); })) };
    zeichne();
  };
  AKTIONEN['vs-staffel-nimm'] = function (t) {
    var V = S.vsStaffel, x = V.L.filter(function (y) { return y.art === t.getAttribute('data-art'); })[0];
    aendere(function (P) { var p = P.preise.filter(function (y) { return y.id === V.id; })[0]; p.staffel = JSON.parse(JSON.stringify(x.D.staffel)); delete p.preisVonHand; delete p.bezug; p.begruendung = 'Vorschlag Staffel: ' + STAFFEL_ART[x.art]; }, 'Staffel übernommen');
  };

  ANSICHTEN.vorschlaege = function () {
    var h = ansichtKopf(REG_BY.vorschlaege, 'Preisstruktur, Jahrespreise, Rundung und Staffeln vergleichen und übernehmen.');
    if (!ok()) return h + '<div class="card"><p class="leer-text">Rechnung gesperrt, siehe Prüfungen.</p></div>';
    if (!S.R.kostentraeger.some(function (p) { return p.imLaufzeitumsatz && p.umsatz; })) return h + '<div class="card"><p class="leer-text">Noch kein Preis mit Planmenge.</p></div>';
    return h + vsStruktur() + vsJahre() + vsRundung() + vsStaffel();
  };
  function vorschlagPruefungen(P, R, add) {
    PG.zuVieleStellen(P).forEach(function (x) {
      add('gelb', x.name + ': ' + x.was + ' ' + euro(x.wert, PG.nachkommastellen(x.wert)) + ' hat mehr als ' + x.stellen + ' Nachkommastellen, die der Kunde vorgibt', 'preise', 'Regel',
        { feld: x.feld, sel: x.id, fix: { text: 'Auf ' + euro(x.gerundet, x.stellen) + ' runden', tu: function (Q) { setze(Q, x.feld, x.gerundet); } } });
    });
    if (!R || R.gesperrt) return;
    R.kostentraeger.forEach(function (p) {
      if (!p.staffel || p.staffel.art !== 'grundpreis') return;
      if (R.jahre.some(function (j) { return !p.mengen[j]; })) add('gelb', p.name + ': Grundpreis in einem Jahr ohne Menge; er zählt dort nicht zum Umsatz', 'preise', 'Regel', { sel: p.id });
    });
  }
