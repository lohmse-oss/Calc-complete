  /* Zuschläge (Satzmatrix, Wasserfall), Verteilung auf Preisbausteine, Preisblatt mit Preis-Mengen-Kurve. */

  // ───── Tooltip für Diagramme: Elemente mit data-dia (Text, Zeilen mit „|“ getrennt; weißer Kasten wie alle Tooltips) ─────
  var tipEl = null;
  function tipZeigen(e, el) {
    if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'tip'; tipEl.setAttribute('role', 'tooltip'); document.body.appendChild(tipEl); }
    var t = el.getAttribute('data-dia').split('|');
    tipEl.innerHTML = '';
    var b = document.createElement('b'); b.textContent = t[0]; tipEl.appendChild(b);
    t.slice(1).forEach(function (z) { var d = document.createElement('div'); d.textContent = z; tipEl.appendChild(d); });
    var r = el.getBoundingClientRect(), x = e && e.clientX ? e.clientX : r.left + r.width / 2, y = e && e.clientY ? e.clientY : r.top;
    tipEl.style.left = Math.min(x + 14, window.innerWidth - 220) + 'px'; tipEl.style.top = Math.max(y - 10 - tipEl.offsetHeight, 8) + 'px'; tipEl.hidden = false;
  }
  function tipWeg() { clearTimeout(tipZeit); tipWartet = null; if (tipEl) tipEl.hidden = true; }
  // Beim Zeigen erst nach 500 ms (wie alle Hinweise); steht der Kasten schon, folgt er dem Zeiger ohne Warten
  var tipZeit = 0, tipWartet = null, tipZeiger = null;
  function tipPlane(e, el) {
    tipZeiger = e;
    if (tipEl && !tipEl.hidden) { tipZeigen(e, el); return; }
    if (tipWartet === el) return;
    clearTimeout(tipZeit); tipWartet = el;
    tipZeit = setTimeout(function () { tipWartet = null; if (document.contains(el)) tipZeigen(tipZeiger, el); }, TITELTIPP_WARTE);
  }
  document.addEventListener('pointermove', function (e) { var el = e.target.closest && e.target.closest('[data-dia]'); if (el) tipPlane(e, el); else tipWeg(); });
  document.addEventListener('focusin', function (e) { var el = e.target.closest && e.target.closest('[data-dia]'); if (el) tipZeigen(null, el); else tipWeg(); });

  // ───── Zuschläge ─────
  function blockSummen() {
    var R = S.R, out = {};
    K.BLOECKE.forEach(function (b) {
      var s = { kosten: 0, gewinn: 0, risiko: 0, umlagen: 0, verhandlung: 0, umsatzOhneV: 0, umsatzMitV: 0 };
      R.jahre.forEach(function (j) { var x = R.bloecke[b][j]; Object.keys(s).forEach(function (f) { s[f] += x[f]; }); });
      out[b] = s;
    });
    return out;
  }
  // ───── Zuschläge je Kostenblock, Kostenposition und Jahr (Nr. 26) ─────
  var SATZ_ARTEN = ['std', 'ohneMarge', 'ohne', 'handling', 'individuell'];
  var SATZ_ART_TEXT = { std: 'wie Standard', ohneMarge: 'ohne Marge', ohne: 'ohne Zuschläge', handling: 'Kosten + Handling', individuell: 'individuell' };
  // Kostenblock eines Eintrags der Projektakte (Liste und Eintrag)
  function blockVon(liste, x) { return liste === 'personal' ? (x.herkunft === 'fremd' ? 'fremdpersonal' : 'personal') : liste === 'overhead' ? 'personal' : liste === 'capex' ? 'capex' : x.block; }
  function ansichtVon(a) { return a.typ === 'overhead' ? 'overhead' : a.typ === 'personal' || a.typ === 'fremdpersonal' ? 'personal' : a.typ === 'capex' ? 'capex' : a.block; }
  function euroVz(v) { return (v > 0.5 ? '+' : '') + euro(v); }
  function ppVz(v) { return (v > 0.00005 ? '+' : '') + zahl(v * 100, 2) + ' Pp.'; }
  function satzWahl(p, block, art, pos, name, id) {
    return '<select class="satzart" data-satzart="' + esc(p) + '" data-block="' + esc(block) + '"' + (pos ? ' data-pos' : '') + (id ? ' id="' + esc(id) + '"' : '') + ' aria-label="Schnellwahl Zuschläge ' + esc(name) + '">' +
      SATZ_ARTEN.map(function (a) { return '<option value="' + a + '"' + (a === art ? ' selected' : '') + '>' + esc(a === 'std' && pos ? 'wie Kostenblock' : SATZ_ART_TEXT[a]) + '</option>'; }).join('') + '</select>';
  }
  // Eintrag der Projektakte zu einer Kennung im Namensraum der Kostenpositionen
  function kostenpositionQuelle(id) {
    var P = S.P, t = null;
    ['personal', 'overhead', 'capex', 'positionen'].forEach(function (l) { (P[l] || []).forEach(function (x) { if (x && x.id === id) t = x; }); });
    return t;
  }
  function satzChip(x) { var a = K.satzArt(x && x.saetze); return a ? ' <span class="chip abw" title="eigene Zuschläge (Zuschläge im Detail)">' + esc(SATZ_ART_TEXT[a]) + '</span>' : ''; }
  // Schnellwahl auf ein Übersteuerungsobjekt anwenden. cur: bisher geltende Sätze (Startwerte für „individuell“); fb: Sätze der
  // nächsten Stufe, deren Umlagen das vorbelegte Handling gerade deckt (Gewinn 0)
  function satzArtSetzen(o, art, cur, fb) {
    K.SATZ_FELDER.concat(['handling', 'istkosten']).forEach(function (f) { delete o[f]; });
    if (art === 'std') delete o.begruendung;
    else if (art === 'ohneMarge') K.MARGEN.forEach(function (f) { o[f] = 0; });
    else if (art === 'ohne') K.SATZ_FELDER.forEach(function (f) { o[f] = 0; });
    else if (art === 'handling') { var u = (fb.hv || 0) + (fb.bu || 0) + (fb.nl || 0); o.handling = u > 0 && u < 1 ? Math.ceil(u / (1 - u) * 1e4) / 1e4 : 0; }
    else if (art === 'individuell') K.SATZ_FELDER.forEach(function (f) { o[f] = Math.max(0, Math.round((cur[f] || 0) * 1e10) / 1e10); });
  }
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (!el.hasAttribute || !el.hasAttribute('data-satzart') || !S.P) return;
    var p = el.getAttribute('data-satzart'), art = el.value, block = el.getAttribute('data-block'), pos = el.hasAttribute('data-pos'), j0 = jahre()[0];
    var cur = pos ? K.saetze(S.P, block, j0, hole(S.P, p)) : K.saetze(S.P, block, j0), fb = pos ? K.saetze(S.P, block, j0) : K.saetze(S.P, '_', j0);
    aendere(function (P) {
      var o = hole(P, p); o = o && typeof o === 'object' ? o : {};
      satzArtSetzen(o, art, cur, fb);
      setze(P, p, Object.keys(o).length ? o : undefined);
    }, 'Zuschläge ' + (el.getAttribute('aria-label') || '').replace('Schnellwahl Zuschläge ', '') + ': ' + (art === 'std' && pos ? 'wie Kostenblock' : SATZ_ART_TEXT[art]));
  });
  AKTIONEN['satz-jahre'] = function (t) { var b = t.getAttribute('data-b'); S.offen.satzJahre = S.offen.satzJahre === b ? null : b; zeichne(); };

  var IST_TEXT = 'Nur ankreuzen, wenn der Vertrag die Erstattung der tatsächlichen Kosten vorsieht. In der Risikobewertung steigt und fällt der Preis dann mit diesen Kosten; ohne Haken trägt das Angebot die Abweichung. Der Angebotspreis ändert sich nicht.';
  // Zuschläge im Detail einer Kostenposition: Schnellwahl, Handling, eigene Sätze, Begründung, geltende Sätze und Wirkung
  function zuschlagBox(liste, i) {
    var P = S.P, x = P[liste][i], block = blockVon(liste, x), o = x.saetze || {}, art = K.satzArt(o) || 'std', b = [liste, i, 'saetze'], js = jahre(), jv = jahrSicht();
    if (!js.length || !block || (istLight() && !hatWert(x.saetze))) return '';
    var eff = K.saetze(P, block, jv, x.saetze), ref = K.saetze(P, block, jv), id = 'sa-' + String(x.id).replace(/[^a-zA-Z0-9]/g, '-');
    var a = ok() ? S.R.saetzeAbweichungen.filter(function (y) { return y.ebene === 'position' && y.id === x.id; })[0] : null;
    var h = '<h3 style="margin-top:14px">Zuschläge</h3><div class="felder eng"><div class="feld"><label for="' + id + '">Schnellwahl</label>' + satzWahl(b.join('.'), block, art, true, x.name || x.id, id) + '</div>';
    if (art === 'handling') h += feld(b.concat('handling'), 'Handling auf die Kosten', 'pct', { erkl: 'Preis = Kosten × (1 + Handling)' }) + feld(b.concat('istkosten'), 'Abrechnung nach Ist-Kosten', 'bool', { text: 'Kunde erstattet die Ist-Kosten', erkl: IST_TEXT });
    if (art === 'individuell') h += K.SATZ_FELDER.map(function (f) {
      var v = o[f];
      return v && typeof v === 'object' ? anzeige(TEXTE.satzLang[f], esc(verlaufKurz(v, 'pct')) + ' <span class="chip abw">je Jahr</span>') : feld(b.concat(f), TEXTE.satzLang[f], 'pct', { platzhalter: zeigWert(ref[f], 'pct') });
    }).join('');
    if (art !== 'std') h += feld(b.concat('begruendung'), 'Begründung', 'text', { breit: true, klasse: o.begruendung ? '' : 'fehlt', platzhalter: 'Begründung fehlt, z. B. Durchlaufposten nach Vertrag' });
    h += '</div>';
    var w = a ? K.wirkungSaetze(P, { position: x.id }) : null;
    h += '<p class="hinweis">Gilt ' + jv + ': Gewinn ' + pct(eff.gewinn, 2) + ', Risiko ' + pct(eff.risiko, 2) + ', Umlagen ' + pct(eff.hv + eff.bu + eff.nl, 2) + ', Verhandlung ' + pct(eff.verhandlung, 2) +
      (art === 'std' ? ' (wie ' + esc(TEXTE.block[block]) + ', ' + schritt('zuschlaege') + ')' : '') + '.' +
      (w ? ' Wirkung gegenüber dem Kostenblock: EBITA ' + euroVz(w.ebita) + ', Marge ' + ppVz(w.marge) + ', Laufzeitumsatz ' + euroVz(w.laufzeitumsatz) + '.' : '') +
      (a && a.unterdeckung < -0.5 ? ' <b>Das Handling deckt die Umlagen nicht: Beitrag ' + euro(a.unterdeckung) + '.</b>' : '') +
      (a && a.umlagenNull ? ' Umlagen 0: nur richtig, wenn die Gesellschaft auf diesen Umsatz keine Umlage erhebt; sonst „ohne Marge“.' : '') + '</p>';
    return h;
  }

  ANSICHTEN.zuschlaege = function () {
    var P = S.P, R = ok() ? S.R : null, B = R ? blockSummen() : null, js = jahre(), jv = jahrSicht(), offen = S.offen.satzJahre, AB = {};
    (R ? R.saetzeAbweichungen : []).forEach(function (a) { if (a.ebene === 'block') AB[a.block] = a; });
    var h = ansichtKopf(REG_BY.zuschlaege, 'Zuschläge im Hundert je Kostenblock; Abweichungen vom Standard der Gesellschaft brauchen eine Begründung.');
    var spalten = K.SATZ_FELDER.length + 3;
    h += '<div class="card"><h3>Satzmatrix' + (js.length > 1 ? ' <span class="dim">' + jv + '</span>' : '') + '</h3><div class="tw"><table class="tb matrix"><thead><tr><th>Kostenblock</th><th>Schnellwahl</th>' +
      K.SATZ_FELDER.map(function (f) { return '<th class="z" title="' + esc(TEXTE.satzLang[f]) + '">' + esc(f === 'verhandlung' ? 'Verh.' : TEXTE.satz[f]) + '</th>'; }).join('') +
      '<th class="z" title="Gewinn + Risiko + Umlagen im Hundert, ohne Verhandlung">Summe</th></tr></thead><tbody>';
    ['standard'].concat(K.BLOECKE).forEach(function (b) {
      var std = b === 'standard', s = (P.saetze || {})[b] || {}, art = std ? null : K.satzArt(s) || 'std', hand = art === 'handling', a = AB[b], name = std ? 'Standard' : TEXTE.block[b];
      var eff = js.length ? K.saetze(P, std ? '_' : b, jv) : {}, ref = js.length ? K.saetze(P, '_', jv) : {}, ih = (eff.gewinn || 0) + (eff.risiko || 0) + (eff.hv || 0) + (eff.bu || 0) + (eff.nl || 0);
      var zellen = K.SATZ_FELDER.map(function (f) {
        var v = s[f], abwF = !std && v !== undefined && v !== null && Math.abs((eff[f] || 0) - (ref[f] || 0)) > 1e-12;
        if (hand && K.MARGEN.indexOf(f) >= 0) return '<td class="z satz abgeleitet" title="aus dem Handling abgeleitet: Gewinn ist der Rest nach den Umlagen">' + pct(eff[f], 2) + '</td>';
        if (v && typeof v === 'object') return '<td class="z satz' + (abwF ? ' abw' : '') + '"><button type="button" class="jw-knopf" data-act="satz-jahre" data-b="' + b + '" title="Sätze je Jahr bearbeiten">' + pct(eff[f], 2) + '<span class="chip abw">je Jahr</span></button></td>';
        return '<td class="z satz' + (abwF ? ' abw' : '') + '">' + eingabe(['saetze', b, f], 'pct', { label: TEXTE.satzLang[f] + ' ' + name, platzhalter: std ? '' : zeigWert(ref[f] || 0, 'pct'), titel: abwF ? 'Abweichung vom Standard ' + pct(ref[f] || 0, 2) : '' }) + '</td>';
      }).join('');
      var wahl = std ? '<span class="dim">Stammdaten</span>' : satzWahl('saetze.' + b, b, art, false, TEXTE.block[b]);
      if (zeige('satzJahre')) wahl += '<button type="button" class="ib jw" data-act="satz-jahre" data-b="' + b + '" aria-expanded="' + (offen === b) + '" aria-label="Sätze je Jahr ' + esc(name) + '" title="Sätze je Jahr">⋯</button>';
      if (hand) wahl += '<span class="hand-satz">Handling ' + eingabe(['saetze', b, 'handling'], 'pct', { label: 'Handling ' + TEXTE.block[b] }) + '</span><label class="check ist-satz" title="' + esc(IST_TEXT) + '">' + eingabe(['saetze', b, 'istkosten'], 'bool', { label: 'Abrechnung nach Ist-Kosten ' + TEXTE.block[b] }) + '<span>Ist-Kosten</span></label>';
      var w = a && R ? K.wirkungSaetze(P, { block: b }) : null;
      h += '<tr class="' + (std ? 'std' : '') + (a || s.begruendung ? ' mit-beg' : '') + '"><td class="name">' + (std ? 'Standard der Gesellschaft' : esc(TEXTE.block[b])) + (B && !std && !B[b].kosten ? '<span class="sub">keine Kosten</span>' : '') + '</td><td class="wahl">' + wahl + '</td>' + zellen +
        '<td class="z' + (ih >= 1 ? ' rot' : '') + '">' + pct(ih, 1) + '</td></tr>';
      // Abweichung: Wirkung auf das EBITA und Begründung in einer eigenen Zeile
      if (!std && (a || s.begruendung)) h += '<tr class="beg-zeile"><td></td><td colspan="' + (spalten - 1) + '"><div class="beg-in">' +
        '<span class="wirkung">' + (w ? 'Wirkung: EBITA <b>' + euroVz(w.ebita) + '</b> · Marge ' + ppVz(w.marge) + ' · Laufzeitumsatz ' + euroVz(w.laufzeitumsatz) : 'keine Wirkung') +
        (a && a.unterdeckung < -0.5 ? ' · <b class="warn">Handling deckt die Umlagen nicht (' + euro(a.unterdeckung) + ')</b>' : '') + (a && a.umlagenNull ? ' · Umlagen 0' : '') + '</span>' +
        eingabe(['saetze', b, 'begruendung'], 'text', { klasse: 'beg-text' + (a && !s.begruendung ? ' fehlt' : ''), label: 'Begründung ' + TEXTE.block[b], platzhalter: a ? 'Begründung fehlt' : 'Begründung' }) + '</div></td></tr>';
      if (offen === b && js.length) {
        var felder = hand ? ['hv', 'bu', 'nl', 'handling'] : K.SATZ_FELDER;
        h += '<tr class="jahre-zeile"><td colspan="' + spalten + '"><div class="satz-jahre"><table class="tb"><thead><tr><th>' + esc(name) + ' je Jahr</th>' + js.map(function (j) { return '<th class="z">' + j + '</th>'; }).join('') + '</tr></thead><tbody>' +
          felder.map(function (f) {
            var m = s[f], txt = f === 'handling' ? 'Handling' : TEXTE.satzLang[f];
            return '<tr><td>' + esc(txt) + '</td>' + js.map(function (j) {
              var gesetzt = typeof m === 'number' ? m : (m && typeof m === 'object' ? m[j] : undefined), fbw = std || f === 'handling' ? undefined : K.saetze(P, '_', j)[f];
              return '<td class="z satz' + (gesetzt !== undefined && gesetzt !== null && !std && Math.abs(gesetzt - (fbw || 0)) > 1e-12 ? ' abw' : '') + '"><input type="text" inputmode="decimal" class="num" data-p="' + pAttr(['saetze', b, f, String(j)]) + '" data-t="pct" data-vl="' + pAttr(['saetze', b, f]) + '" data-jall="' + js.join(',') + '"' +
                ' aria-label="' + esc(txt + ' ' + name + ' ' + j) + '" value="' + esc(gesetzt === undefined || gesetzt === null ? '' : zeigWert(gesetzt, 'pct')) + '" placeholder="' + esc(fbw === undefined ? '' : zeigWert(fbw, 'pct')) + '" autocomplete="off"></td>';
            }).join('') + '</tr>';
          }).join('') + '</tbody></table><p class="hinweis tt">Werte in %. ' + (std ? 'Ein leeres Jahr gilt als 0.' : 'Ein leeres Jahr gilt wie der Standard (blass).') +
          ' So lassen sich wie in den Jahresköpfen von OPEX, FREMD und MIETE der Mappe einzelne Jahre abweichend setzen, etwa das Anlaufjahr ohne Gewinn. Beim Festpreis zählt die Summe über die Laufzeit.</p></div></td></tr>';
      }
    });
    h += '</tbody></table></div><p class="hinweis tt">HV, BU, NL = Umlagen Hauptverwaltung, Business Unit, Niederlassung. Umsatz = Kosten ÷ (1 − Gewinn − Risiko − Umlagen); Verhandlung = Umsatz ÷ (1 − Verhandlung) − Umsatz.</p>' +
      '<p class="hinweis tt" data-an="Schnellwahl">Schnellwahl: <b>ohne Marge</b> setzt Gewinn, Risiko und Verhandlung auf 0, die Umlagen bleiben (Durchlaufposten). <b>ohne Zuschläge</b> setzt auch die Umlagen auf 0; das ist nur richtig, wenn die Gesellschaft auf diesen Umsatz keine Umlage erhebt. ' +
      '<b>Kosten + Handling</b>: Preis = Kosten × (1 + Handling); daraus werden die Umlagen gedeckt, der Rest ist Gewinn (vorbelegt so, dass der Gewinn 0 ist). ⋯ öffnet die Sätze je Jahr. Verh. = Verhandlungsaufschlag; Summe = Gewinn + Risiko + Umlagen. Wirkung: EBITA mit der Zeile gegenüber dem Standard. Die Ziel-EBITA-Marge gilt für das ganze Angebot.</p></div>';
    h += nlKarte(P, R);
    // Eigene Sätze je Kostenposition
    var AP = R ? R.saetzeAbweichungen.filter(function (a) { return a.ebene === 'position'; }) : [];
    h += '<div class="card"><h3>Eigene Sätze je Kostenposition</h3>' + (AP.length ? '<div class="tw"><table class="tb"><thead><tr><th>Kostenposition</th><th>Kostenblock</th><th>Sätze</th><th class="z">Wirkung EBITA</th><th>Begründung</th></tr></thead><tbody>' +
      AP.map(function (a) {
        var w = K.wirkungSaetze(P, { position: a.id });
        return '<tr><td class="name"><a href="#/' + esc(ansichtVon(a)) + '" data-go="' + esc(ansichtVon(a)) + '" data-sel="' + esc(a.id) + '">' + esc(a.name || a.id) + '</a></td><td>' + esc(TEXTE.block[a.block] || a.block) + '</td><td>' + esc(SATZ_ART_TEXT[a.art]) +
          (a.handling !== null ? ' ' + pct(a.handling, 1) : '') + (a.umlagenNull ? '<span class="sub">Umlagen 0</span>' : '') + '</td><td class="z">' + (w ? euroVz(w.ebita) + '<span class="sub">' + ppVz(w.marge) + '</span>' : '–') + (a.unterdeckung < -0.5 ? '<span class="sub warn">deckt Umlagen nicht</span>' : '') + '</td>' +
          '<td>' + (a.begruendung ? esc(a.begruendung) : '<span class="chip gelb">fehlt</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="leer-text">Keine. Eigene Sätze setzt das Detail einer Kostenposition im Abschnitt Zuschläge, z. B. eine einzelne Fremdleistung als Durchlaufposten.</p>') + '</div>';
    if (!R) return h + '<div class="card"><p class="leer-text">Rechnung gesperrt, siehe Prüfungen.</p></div>';
    // Wasserfall
    var t = { kosten: 0, umlagen: 0, risiko: 0, gewinn: 0, verhandlung: 0, ohneV: 0, mitV: 0 };
    K.BLOECKE.forEach(function (b) { var x = B[b]; t.kosten += x.kosten; t.umlagen += x.umlagen; t.risiko += x.risiko; t.gewinn += x.gewinn; t.verhandlung += x.verhandlung; t.ohneV += x.umsatzOhneV; t.mitV += x.umsatzMitV; });
    var U = R.ueberleitung, lzu = R.laufzeitumsatz.angebot, diff = lzu - t.mitV, max = Math.max(t.mitV, lzu) * 1.02;
    t.zinsen = U.zinsen || 0;
    // Umlagen gelten vom angebotenen Umsatz, also auch auf den Verhandlungsaufschlag; der Risikozuschlag zählt nicht als Aufwand
    var ebitaBei = function (u) { return pct((u - t.kosten + t.zinsen - t.umlagen * (t.ohneV ? u / t.ohneV : 1)) / u); };
    var stufen = [
      { l: 'Selbstkosten', a: 0, w: t.kosten, sum: true },
      { l: '+ Umlagen HV, BU, NL', a: t.kosten, w: t.umlagen },
      { l: '+ Risiko', a: t.kosten + t.umlagen, w: t.risiko },
      { l: '+ Gewinn', a: t.kosten + t.umlagen + t.risiko, w: t.gewinn },
      { l: '= Walkaway (Preis ohne Verhandlungsaufschlag)', a: 0, w: t.ohneV, sum: true, s: 'EBITA ' + ebitaBei(t.ohneV) },
      { l: '+ Verhandlung', a: t.ohneV, w: t.verhandlung },
      { l: '= Angebot (kalkuliert)', a: 0, w: t.mitV, sum: true, s: 'EBITA ' + ebitaBei(t.mitV) }
    ];
    if (Math.abs(diff) >= 1) stufen.push({ l: (diff < 0 ? '− ' : '+ ') + 'Überleitung', a: Math.min(t.mitV, lzu), w: Math.abs(diff), s: 'siehe Prüfungen' });
    stufen.push({ l: '= Laufzeitumsatz (Preis × Menge)', a: 0, w: lzu, sum: true, s: 'EBITA ' + pct(U.marge) });
    h += '<div class="card"><h3>Preisbildung über die Laufzeit</h3><div class="wf" role="table" aria-label="Wasserfall der Preisbildung">' + stufen.map(function (x) {
      return '<div class="zr" role="row"><div class="wl' + (x.sum ? ' sum' : '') + '" role="rowheader">' + esc(x.l) + '</div><div class="wb" role="cell"><i class="' + (x.sum ? 'sum' : '') + '" style="left:' + (x.a / max * 100).toFixed(3) + '%;width:' + Math.max(x.w / max * 100, 0.3).toFixed(3) + '%" tabindex="0" data-dia="' + esc(euro(x.w) + '|' + x.l.replace(/^[=+−] /, '') + (x.sum ? '' : '|' + pct(x.w / t.mitV) + ' vom Angebot')) + '"></i></div>' +
        '<div class="wv' + (x.sum ? ' sum' : '') + '" role="cell">' + euro(x.w) + (x.s ? '<small>' + esc(x.s) + '</small>' : '') + '</div></div>';
    }).join('') + '</div><p class="hinweis tt">EBITA = Umsatz − Selbstkosten ohne kalkulatorische Zinsen − Umlagen vom angebotenen Umsatz. Gross Profit = EBITA + HV + BU. Der Risikozuschlag ist Preisbestandteil, kein Aufwand. Maßgeblich ist der Laufzeitumsatz aus gerundeten Preisen × Planmengen. Selbstkosten sind die Kosten des Projekts, ohne Umlagen für Hauptverwaltung, Business Unit und Niederlassung; das Lehrbuch zählt Verwaltung und Vertrieb dazu.' +
      (t.zinsen ? ' Die kalkulatorischen Zinsen (' + euro(t.zinsen) + ') stecken in den Selbstkosten und damit in den Preisen, sind aber keine Aufwendungen und zählen nicht gegen das EBITA.' : '') + '</p></div>';
    // Abrufstunden zu Vollkosten (Nr. 24)
    var AG = U.abrufGemeinkosten || {}, ABR = P.abruf || {}, unter = typeof ABR.gemeinkosten === 'number' && ABR.gemeinkosten < AG.kalkuliert - 1e-9;
    h += '<div class="card"><h3>Abrufstunden</h3><div class="felder eng">' +
      feld('abruf.gemeinkosten', 'Gemeinkostenzuschlag', 'pct', { platzhalter: zeigWert(AG.kalkuliert || 0, 'pct') + ' (kalkuliert)', erkl: 'leer: indirekte ÷ direkte Personalkosten' }) +
      feld('abruf.begruendung', 'Begründung', 'text', { klasse: unter && !ABR.begruendung ? 'fehlt' : '', platzhalter: unter ? 'Begründung fehlt' : 'nur bei kleinerem Satz' }) + '</div>' +
      '<p class="hinweis tt">Abrufstunden werden zu Vollkosten bepreist: AG-Lohn der Funktion × (1 + Gemeinkostenzuschlag ' + pct(AG.satz || 0) + '), darauf die Zuschläge im Hundert. Der Zuschlag deckt Teamleitung, Disposition und Arbeitsmittel des Standorts; derselbe Satz dient für Nachträge. Ein kleinerer Satz (Teilkosten) braucht eine Begründung und steht gelb in der Überleitung.</p>' +
      '<h3 style="margin-top:14px">Regiesätze der Geräte</h3><div class="felder eng">' +
      feld('abruf.ffzAuslastung', 'Auslastung', 'pct', { platzhalter: '40', erkl: 'Geplante Belastung des Geräts: Einsatzstunden ÷ verfügbare Stunden. Nicht die technische Verfügbarkeit.' }) +
      feld('abruf.ffzBetriebskosten', 'Betriebskosten', 'pct', { platzhalter: '20', erkl: 'Zuschlag für Energie, Reifen, Schäden' }) +
      feld('abruf.ffzSchichten', 'Schichten je Tag', 'zahl', { platzhalter: '1' }) + '</div>' + regieTabelle(S.R.regiesaetze) +
      '<p class="hinweis tt">Regiesatz = Kosten des Geräts je Jahr ÷ Anzahl ÷ (Arbeitstage Kunde × Schichten × Stunden je Tag × Auslastung). Kommt das Gerät mit Einsatzstunden aus dem Prozesszeitentool, zählen diese statt der pauschalen Auslastung. Positionen „je Einsatzstunde“ dieses Geräts, etwa Strom, ersetzen den Zuschlag der Betriebskosten. Vollkosten mit Betriebskosten (wie OPEX der Mappe V6.1). Ein Preisbaustein mit Status Abruf und Gerät rechnet damit seinen Stundenpreis.</p></div>';
    // Beträge je Kostenblock
    var mitKosten = K.BLOECKE.filter(function (b) { return B[b].kosten; });
    h += '<div class="card"><h3>Beträge je Kostenblock</h3><div class="tw"><table class="tb"><thead><tr><th>Kostenblock</th><th class="z">Kosten</th><th class="z">Zuschläge</th><th class="z">Umsatz</th><th class="z">Anteil</th></tr></thead><tbody>' +
      mitKosten.map(function (b) { var x = B[b]; return '<tr><td>' + esc(TEXTE.block[b]) + '</td><td class="z">' + euro(x.kosten) + '</td><td class="z" data-dia="' + esc('Zuschläge ' + TEXTE.block[b] + '|Gewinn ' + euro(x.gewinn) + '|Risiko ' + euro(x.risiko) + '|Umlagen ' + euro(x.umlagen) + '|Verhandlung ' + euro(x.verhandlung)) + '">' + euro(x.umsatzMitV - x.kosten) + '</td><td class="z">' + euro(x.umsatzMitV) + '</td><td class="z">' + pct(x.umsatzMitV / t.mitV) + '</td></tr>'; }).join('') +
      '</tbody><tfoot><tr><td>Summe</td><td class="z">' + euro(t.kosten) + '</td><td class="z">' + euro(t.mitV - t.kosten) + '</td><td class="z">' + euro(t.mitV) + '</td><td class="z">100,0 %</td></tr></tfoot></table></div></div></div>';
    return h;
  };

  var BAND_TEXT = 'Höchster Stückpreis im Band, neu gerechnet mit der geänderten Menge nur dieses Bausteins. Fixe Kosten mit Gewichten verteilen sich dabei neu auf alle Bausteine nach Gewicht × Menge; ein Teil wandert zu den übrigen.';
  // Platzhalter im Fixanteil: was ohne Eingabe gilt
  function fixPlatz(x, v, treiber) {
    var r = rVon('positionen', x.id);
    return r && r.folgt ? 'Menge' : treiber ? 'Gewichte' : v ? '100' : '';
  }
  function regieTabelle(rs) {
    if (!rs || !rs.length) return '<p class="hinweis">Keine Leasinggeräte und kein Abrufbaustein mit Gerät.</p>';
    return '<div class="tw"><table class="tb"><thead><tr><th>Gerät</th><th class="z">Anzahl</th><th class="z">Einsatzstunden je Gerät und Jahr</th><th class="z" title="ohne Strom, Wartung und andere Betriebskosten">Gerät je Stunde</th><th class="z" title="Gerät und Betriebskosten, ohne Zuschläge">mit Betriebskosten je Stunde</th></tr></thead><tbody>' +
      rs.map(function (r) { return '<tr><td class="name">' + esc(r.name || r.id) + '</td><td class="z">' + zahl(r.anzahl, 1) + '</td><td class="z">' + zahl(r.stunden, 0) + '<span class="sub">' + (r.quelle ? 'Prozesszeitentool' : 'aus Auslastung ' + pct(r.auslastung, 0)) + '</span></td><td class="z">' + euro(r.kostenStunde, 2) + '</td><td class="z">' + euro(r.vollkostenStunde, 2) + '</td></tr>'; }).join('') +
      '</tbody></table></div>';
  }

  // ───── Verteilung ─────
  function kostenpositionen() {
    // alle Kostenpositionen mit Kosten über die Laufzeit (aus dem Ergebnis, sonst aus der Projektakte)
    var P = S.P, R = ok() ? S.R : null, out = [];
    if (R) [].concat(R.personal, R.overhead, R.capex, R.positionen, R.implementierung).forEach(function (x) { out.push({ id: x.id, name: x.name || x.id, block: x.typ === 'overhead' ? 'overhead' : x.block, kosten: summe(R.jahre.map(function (j) { return x.kosten[j]; })) }); });
    else ['personal', 'overhead', 'capex', 'positionen'].forEach(function (l) { (P[l] || []).forEach(function (x) { out.push({ id: x.id, name: x.name || x.id, block: l === 'personal' ? (x.herkunft === 'fremd' ? 'fremdpersonal' : 'personal') : l === 'overhead' ? 'overhead' : l === 'capex' ? 'capex' : x.block, kosten: null }); }); });
    return out;
  }
  var VT_GRUPPEN = [['personal', 'Personal direkt'], ['fremdpersonal', 'Fremdpersonal'], ['overhead', 'Indirekte Personalkosten'], ['capex', 'Investitionen'], ['opex', 'Betrieb & Leasing'], ['miete', 'Flächen & Miete'], ['fremd', 'Fremdleistungen'], ['sopro', 'Sonderprozesse'], ['implementierung', 'Implementierung']];
  // Mindestbesetzung laut Prozesszeitentool als Tooltip: Dieser Teil bleibt bei weniger Menge
  function vtMindest(id) {
    var x = ok() ? S.R.personal.filter(function (p) { return p.id === id; })[0] : null, a = x && x.mindestAnteil ? S.R.jahre.map(function (j) { return x.mindestAnteil[j] || 0; }) : [], lo = Math.min.apply(null, a), hi = Math.max.apply(null, a);
    return a.length && hi > 0 ? ' title="Mindestbesetzung laut Prozesszeitentool: ' + (hi - lo > 0.005 ? pct(lo, 0) + ' bis ' : '') + pct(hi, 0) + ' der Stunden. Sie bleiben bei weniger Menge."' : '';
  }
  ANSICHTEN.verteilung = function () {
    var P = S.P, R = ok() ? S.R : null, vt = P.verteilung || {}, pbs = (P.preise || []), nurOffen = !!S.filter.vtOffen;
    var kp = kostenpositionen(), k = R ? kennzahlen() : null;
    var h = ansichtKopf(REG_BY.verteilung, 'Je Kostenposition die Anteile auf die Preisbausteine (Summe 100 %) und der Fixanteil.');
    if (k) {
      var anteil = k.kalkuliert ? k.luecke / k.kalkuliert : 0, optJ = R.ueberleitung.optionen;
      h += '<div class="luecke' + (k.luecke > 0.5 ? '' : ' ok') + '"><span class="dot ' + (k.luecke > 0.5 ? 'rot' : 'gruen') + '"></span><span>' + (k.luecke > 0.5 ? '<b>' + euro(k.luecke) + '</b> (' + pct(anteil) + ' des kalkulierten Umsatzes) stecken in keinem Preis' : 'Alle Kosten stecken in Preisen' + (optJ && optJ.selbstkosten > 0.5 ? ', davon ' + euro(optJ.selbstkosten) + ' in Optionen' : '')) + '</span>' +
        '<span class="lb" aria-hidden="true"><i style="width:' + ((1 - anteil) * 100).toFixed(2) + '%"></i>' + (k.luecke > 0.5 ? '<i class="lu" style="width:' + (anteil * 100).toFixed(2) + '%"></i>' : '') + '</span>' +
        '<label class="filter"><input type="checkbox" data-act="vt-filter"' + (nurOffen ? ' checked' : '') + '> nur offene</label></div>';
    }
    if (!pbs.length) return h + '<div class="card"><p class="leer-text">Zuerst Preisbausteine anlegen (' + schritt('preise') + ').</p></div>';
    h += vtLagerLeiste() + '<div class="card">' + vtSammelLeiste(kp) + '<div class="tw"><table class="tb vt"><thead><tr><th>Kostenposition</th><th class="z">Kosten Laufzeit</th><th class="z" title="Anteil der Kosten dieser Position, der bei anderer Menge bleibt">Fixanteil</th>' +
      pbs.map(function (p) { return '<th class="z pb" title="' + esc(p.name || p.id) + '">' + esc(kuerze(p.name || p.id, 40)) + '</th>'; }).join('') + '<th class="z">Summe</th><th><span class="sr-only">Aktion</span></th></tr></thead><tbody>';
    var zeilen = 0;
    VT_GRUPPEN.forEach(function (g) {
      var xs = kp.filter(function (x) { return x.block === g[0]; });
      if (!xs.length) return;
      var auf = S.offen['vt-' + g[0]] !== false, offenG = 0, rows = '';
      xs.forEach(function (x) {
        var v = vt[x.id], treiber = v && v.treiber, sk = vtSchluessel(x.id), s = 0;
        if (v && v.anteile) Object.keys(v.anteile).forEach(function (id) { s += v.anteile[id] || 0; });
        if (v && v.korrektur && !sk) Object.keys(v.korrektur).forEach(function (id) { s += v.korrektur[id] || 0; });
        var sonder = vtSonder(x.id), offen = vtIstOffen(x.id);
        if (offen) offenG++;
        if (nurOffen && !offen) return;
        zeilen++;
        var cells;
        if (sonder) cells = '<td class="z"></td><td colspan="' + (pbs.length + 1) + '" class="dim">' + esc(sonder) + '</td>';
        else if (sk) {   // geschlüsselt: Anteile rechnet der Kern, hier nur angezeigt
          var ra = R && R.verteilungSchluessel && R.verteilungSchluessel[x.id];
          cells = '<td class="z ant">' + eingabe(['verteilung', x.id, 'fix'], 'pct', { label: 'Fixanteil ' + x.name, platzhalter: '100' }) + '</td>' +
            pbs.map(function (p) { var q = ra && ra.anteile[p.id]; return '<td class="z ant"><span class="sl">' + (q ? pct(q, q < 0.1 ? 1 : 0) : '–') + '</span></td>'; }).join('') +
            '<td class="z' + (offen ? ' rot' : '') + '">' + (ra ? (offen ? 'offen' : pct(ra.summe, 0)) : '–') + '</td>';
        } else {
          var b = ['verteilung', x.id];
          cells = '<td class="z ant">' + eingabe(b.concat('fix'), 'pct', { label: 'Fixanteil ' + x.name, platzhalter: fixPlatz(x, v, treiber) }) + '</td>' +
            pbs.map(function (p) {
              if (treiber) {
                var tw = 0; Object.keys(v.treiber).forEach(function (id) { tw += (v.treiber[id] || 0) * jw((ktVon(id) || {}).menge, 0, 0); });
                var anteilT = tw ? (v.treiber[p.id] || 0) * ((ktVon(p.id) || {}).menge || 0) / tw : 0;
                return '<td class="z ant">' + eingabe(b.concat('treiber', p.id), 'zahl', { label: 'Gewicht ' + x.name + ' auf ' + (p.name || p.id), platzhalter: '–' }) + (v.treiber[p.id] ? '<span class="tr">' + pct(anteilT, 0) + '</span>' : '') + '</td>';
              }
              return '<td class="z ant">' + eingabe(b.concat('anteile', p.id), 'pct', { label: 'Anteil ' + x.name + ' auf ' + (p.name || p.id), platzhalter: '–' }) + '</td>';
            }).join('') +
            '<td class="z' + (offen ? ' rot' : '') + '">' + (treiber ? 'Treiber' : (v ? pct(s, 0) : 'offen')) + '</td>';
        }
        rows += '<tr class="' + (offen ? 'offen' : '') + '"><td class="name">' + esc(x.name) + (v && v.quelle === 'prozesszeitentool' ? ' <span class="chip pzt"' + vtMindest(x.id) + '>PZT</span>' : '') + (v && v.korrektur ? ' <span class="chip abw" title="Korrektur von Hand">Korr.</span>' : '') +
          (sk ? ' <span class="chip sl" title="' + esc(sk.erkl) + '">' + esc(sk.text) + '</span>' : '') + '</td><td class="z">' + (x.kosten === null ? '–' : euro(x.kosten)) + '</td>' + cells +
          '<td class="c">' + (sonder || treiber ? '' : sk ? '<button type="button" class="btn klein" data-act="vt-loesen" data-id="' + esc(x.id) + '" title="Schlüssel lösen: die heutigen Anteile werden feste Anteile zum Bearbeiten">lösen</button>'
            : '<button type="button" class="btn klein" data-act="vt-gleich" data-id="' + esc(x.id) + '" title="gleichmäßig auf alle Plan-Preisbausteine mit Menge">gleich</button>' +
              (v && v.anteile && s > 1e-9 && s < 1 - 1e-9 ? ' <button type="button" class="btn klein" data-act="vt-rest" data-id="' + esc(x.id) + '" title="Rest auf 100 %: ' + esc(pct(1 - s, 1)) + ' an die leeren Plan-Preisbausteine mit Menge, gleich verteilt; ohne leere an den größten Anteil">Rest</button>' : '')) + '</td></tr>';
      });
      h += '<tr class="grp" data-act="vt-grp" data-g="' + g[0] + '"><td colspan="' + (pbs.length + 5) + '">' + (auf ? '▾ ' : '▸ ') + esc(g[1]) + ' · ' + xs.length + (offenG ? ' · <span class="neg">' + offenG + ' offen</span>' : '') + '</td></tr>' + (auf ? rows : '');
    });
    if (nurOffen && !zeilen) h += '<tr><td colspan="' + (pbs.length + 5) + '" class="leer-text">Keine offene Kostenposition.</td></tr>';
    h += '</tbody></table></div><p class="hinweis tt" data-an="Fixanteil">Anteile in Prozent der Kosten einer Position; leere Felder sind 0. Fixanteil: Anteil der Kosten, der bei anderer Menge bleibt (100 = alles fix). Der Rest folgt der Menge, Personal mit Gewichten in ganzen Stellen: Die nächste volle Stelle kostet auf einmal, darum springt das Ergebnis; mit Fixanteil 100 entfällt der Sprung. „Menge“: Verbrauch je Einheit ist ganz variabel. Gruppenkopf klappt ein. ' +
      'Geschlüsselte Positionen rechnen ihre Anteile je Jahr aus der übrigen Verteilung; „lösen“ macht daraus feste Anteile.</p></div>';
    return h;
  };
  // Zustand einer Zeile der Verteilung (für Tabelle und Sammelaktion)
  var VT_SCHLUESSEL = { personal: ['nach Personalkosten', 'Gemeinkosten im Verhältnis der direkten Personalkosten je Preisbaustein (Lohnzuschlag); folgt dem Personal, wenn sich Funktionen oder Mengen ändern'],
    kosten: ['nach Einzelkosten', 'im Verhältnis aller direkt verteilten Kosten je Preisbaustein'],
    stunden: ['nach betreuten Stunden', 'im Verhältnis der Einsatzstunden des direkten Personals je Preisbaustein; für Führung und Betreuung'] };
  function vtSchluessel(id) {
    var v = (S.P.verteilung || {})[id];
    if (!v || !(v.schluessel || v.wie)) return null;
    if (v.schluessel) { var t = VT_SCHLUESSEL[v.schluessel] || [v.schluessel, '']; return { text: 'Schlüssel ' + t[0].replace(/^nach /, ''), erkl: t[1] }; }
    var z = kostenpositionen().filter(function (x) { return x.id === v.wie; })[0];
    return { text: 'wie ' + (z ? z.name : v.wie), erkl: 'dieselben Anteile wie ' + (z ? z.name : v.wie) };
  }
  function vtSonder(id) {
    // einmalige Kosten (Nr. 71): der Einmalpreis läuft von selbst, die Umlage wird wie jede Kostenposition verteilt
    var I = K.einmaligVon(S.P, id), t = I && (I.verrechnung || 'einmalpreis');
    if (!I || t === 'umlage' || (t === 'kombination' && !/-einmal$/.test(id))) return '';
    return t !== 'keine' && !(S.P.verteilung || {})[id] ? 'Einmalpreis (automatisch, eigener Preisbaustein)' : (I.verrechnung === 'keine' ? 'nicht verrechnet' + (I.begruendung ? ': ' + I.begruendung : ' (Begründung fehlt)') : '');
  }
  function vtIstOffen(id) {
    if (vtSonder(id)) return false;
    var v = (S.P.verteilung || {})[id], s = 0;
    if (!v) return true;
    if (v.treiber) return false;
    if (v.schluessel || v.wie) { var r = ok() && S.R.verteilungSchluessel && S.R.verteilungSchluessel[id]; return r ? r.summe < 1 - 1e-6 : false; }
    Object.keys(v.anteile || {}).forEach(function (pb) { s += v.anteile[pb] || 0; });
    Object.keys(v.korrektur || {}).forEach(function (pb) { s += v.korrektur[pb] || 0; });
    return Math.abs(s - 1) > 1e-6;
  }
  // Sammelaktion: alle offenen Kostenpositionen (oder die einer Gruppe) auf einmal verteilen
  function vtSammelLeiste(kp) {
    var offen = kp.filter(function (x) { return vtIstOffen(x.id); });
    if (!offen.length) return '';
    var gruppen = VT_GRUPPEN.map(function (g) { return [g[0], g[1], offen.filter(function (x) { return x.block === g[0]; }).length]; }).filter(function (g) { return g[2]; });
    var vorbilder = kp.filter(function (x) { return !vtIstOffen(x.id) && !vtSonder(x.id) && (S.P.verteilung || {})[x.id] && !K.einmaligVon(S.P, x.id); });
    var hatPersonal = kp.some(function (x) { return (x.block === 'personal' || x.block === 'fremdpersonal') && !vtIstOffen(x.id); });
    return '<div class="vt-sammel"><b>Offene verteilen</b>' +
      '<select id="vt-s-bereich" aria-label="Welche offenen Kostenpositionen"><option value="alle">alle offenen (' + offen.length + ')</option>' +
      (gruppen.length > 1 ? gruppen.map(function (g) { return '<option value="' + g[0] + '">' + esc(g[1]) + ' (' + g[2] + ')</option>'; }).join('') : '') + '</select>' +
      '<select id="vt-s-art" aria-label="Wie verteilen">' +
      '<option value="schluessel:personal"' + (hatPersonal ? ' selected' : '') + '>nach Personalkosten (Schlüssel)</option>' +
      '<option value="schluessel:stunden">nach betreuten Stunden (Schlüssel)</option>' +
      '<option value="schluessel:kosten"' + (hatPersonal ? '' : ' selected') + '>nach Einzelkosten (Schlüssel)</option>' +
      '<option value="gleich">gleichmäßig auf die Plan-Preisbausteine</option>' +
      '<optgroup label="ganz auf einen Preisbaustein">' + (S.P.preise || []).map(function (p) { return '<option value="pb:' + esc(p.id) + '">ganz auf ' + esc(kuerze(p.name || p.id, 50)) + '</option>'; }).join('') + '</optgroup>' +
      (vorbilder.length ? '<optgroup label="wie Kostenposition">' + vorbilder.map(function (x) { return '<option value="wie:' + esc(x.id) + '">wie ' + esc(x.name) + '</option>'; }).join('') + '</optgroup>' : '') + '</select>' +
      '<button type="button" class="btn prim klein" data-act="vt-sammel">Verteilen</button>' +
      '<span class="dim">Schlüssel rechnen je Jahr aus der übrigen Verteilung und folgen ihr; die Kosten wandern bei anderen Mengen nicht mit.</span></div>';
  }
  AKTIONEN['vt-sammel'] = function () {
    var bereich = $('#vt-s-bereich').value, art = $('#vt-s-art').value;
    var ids = kostenpositionen().filter(function (x) { return vtIstOffen(x.id) && (bereich === 'alle' || x.block === bereich); }).map(function (x) { return x.id; });
    if (!ids.length) { melde('Keine offene Kostenposition'); return; }
    var ziele = art === 'gleich' ? vtGleichZiele() : null;
    if (ziele && !ziele.length) { melde('Kein Preisbaustein mit Planmenge'); return; }
    var text = art === 'gleich' ? 'gleichmäßig' : art.indexOf('pb:') === 0 ? 'ganz auf ' + ((S.P.preise || []).filter(function (p) { return p.id === art.slice(3); })[0] || {}).name : art.indexOf('wie:') === 0 ? 'wie ' + ((kostenpositionen().filter(function (x) { return x.id === art.slice(4); })[0] || {}).name || art.slice(4)) : VT_SCHLUESSEL[art.slice(11)][0];
    aendere(function (P) {
      P.verteilung = P.verteilung || {};
      ids.forEach(function (id) {
        var v = P.verteilung[id] = P.verteilung[id] || {};
        ['anteile', 'treiber', 'korrektur', 'schluessel', 'wie', 'quelle'].forEach(function (f) { delete v[f]; });
        if (ziele) v.anteile = vtGleichAnteile(ziele);
        else if (art.indexOf('pb:') === 0) { v.anteile = {}; v.anteile[art.slice(3)] = 1; }
        else if (art.indexOf('wie:') === 0) v.wie = art.slice(4);
        else v.schluessel = art.slice(11);
      });
    }, ids.length + (ids.length === 1 ? ' Kostenposition' : ' Kostenpositionen') + ' verteilt: ' + text);
  };
  // Lagerkosten verursachungsgerecht: Fläche, Regal und Lagertechnik hängen an den Palettenplätzen, nicht an den Personalkosten.
  // Mit der Lagerbasis des Lagerplaners lässt sich ein Preisbaustein Lagerung (belegter Palettenplatz × Monat) anlegen. Menge ist der
  // Mittelbestand (Nr. 89): Bezahlt wird, was im Mittel belegt ist; die Kosten der freien Plätze stecken im Preis.
  var LAGER_PB = 'lp-lagerung';
  function vtLagerBasis() { var q = ((S.P.quellen || {}).lagerplaner || {}).lager; return q && (q.stellplaetze > 0 || q.bestand > 0) ? q : null; }
  function vtLagerMittel(q) { return q.bestandMittel || q.bestand || 0; }
  function vtLagerMengen(basis) {
    var Z = S.P.zeitraum || {}, m = {}, ach = Z.sop && Z.eop ? K.zeitachse(Z.sop, Z.eop) : null;
    if (ach) ach.jahre.forEach(function (j) { m[j] = Math.round(basis * ach.monate[j]); });
    return ach ? m : null;
  }
  // Früher angelegte Bausteine rechnen mit den Stellplätzen: nur dann umstellen lassen, eigene Mengen bleiben unangetastet
  function vtLagerAlt(q, pb) {
    var m = q.stellplaetze > 0 && vtLagerMittel(q) > 0 && vtLagerMengen(q.stellplaetze), J = Object.keys(m || {});
    return vtLagerMittel(q) !== q.stellplaetze && J.length > 0 && J.every(function (j) { return (pb.mengen || {})[j] === m[j]; });
  }
  function vtLagerKarte(text, tipp, knopf, act) {
    return '<div class="card vt-lager"><b>Lagerkosten aus dem Lagerplaner</b> <span class="dim" title="' + tipp + '">' + text + '</span>' +
      (act ? ' <button type="button" class="btn klein" data-act="' + act + '">' + knopf + '</button>' : '') + '</div>';
  }
  function vtLagerText(q) { return zahl(vtLagerMittel(q), 0) + ' Paletten ' + (q.bestandMittel ? 'Mittelbestand' : 'Bestand, ohne Spitzenfaktor im Lagerplaner'); }
  function vtLagerLeiste() {
    var q = vtLagerBasis(), pb = (S.P.preise || []).filter(function (p) { return p.id === LAGER_PB; })[0];
    if (!q || !(S.P.capex || []).concat(S.P.positionen || []).some(function (x) { return x.lp; })) return '';
    if (pb) return !vtLagerAlt(q, pb) ? '' : vtLagerKarte('Der Preisbaustein Lagerung rechnet mit ' + zahl(q.stellplaetze, 0) + ' Stellplätzen statt ' + vtLagerText(q) + '.',
      'Bezahlt der Kunde je belegtem Platz, ist der Umsatz mit allen Stellplätzen zu hoch.', 'Auf Mittelbestand umstellen', 'vt-lager-mittel');
    if (!vtLagerMittel(q)) return vtLagerKarte('Der Lagerplaner nennt keinen Bestand. Preisbaustein Lagerung von Hand anlegen.', 'Die Menge ist der Mittelbestand in Paletten × Monate.');
    return vtLagerKarte('Eigener Preisbaustein je belegtem Palettenplatz und Monat (' + vtLagerText(q) + ').',
      'Nach Personalkosten verteilt, landen Miete, Regale und Stapler auch in Kommissionierung und Versand. Zahlt der Kunde eine fest vorgehaltene Kapazität, die Menge von Hand auf die Stellplätze setzen.', 'Preisbaustein Lagerung anlegen und Lagerkosten zuordnen', 'vt-lager-pb');
  }
  AKTIONEN['vt-lager-pb'] = function () {
    var q = vtLagerBasis(), m = q && vtLagerMittel(q) > 0 && vtLagerMengen(vtLagerMittel(q)), n = 0;
    if (!m) { melde('Bestand des Lagerplaners oder Zeitraum fehlt'); return; }
    aendere(function (P) {
      (P.preise = P.preise || []).push({ id: LAGER_PB, name: 'Lagerung je belegtem Palettenplatz und Monat', einheit: 'Palettenplatz × Monat', mengen: m });
      // Fläche (Miete, Nebenkosten), Regal und Stapler für die Lagerung aus dem Lagerplaner ganz auf die Lagerung; Mitgänger-FFZ (WE/WA) bleiben offen
      P.verteilung = P.verteilung || {};
      (P.capex || []).concat(P.positionen || []).forEach(function (x) {
        if (!x.lp || /ameise|mitgaenger/i.test(x.lp)) return;
        if (x.block && ['miete', 'opex'].indexOf(x.block) < 0) return;
        P.verteilung[x.id] = { anteile: {} }; P.verteilung[x.id].anteile[LAGER_PB] = 1; n++;
      });
    }, 'Preisbaustein Lagerung angelegt');
    melde('Preisbaustein Lagerung angelegt (' + vtLagerText(q) + ' × Monate); ' + n + ' Lagerkosten zugeordnet');
  };
  AKTIONEN['vt-lager-mittel'] = function () {
    var q = vtLagerBasis(), m = q && vtLagerMengen(vtLagerMittel(q));
    if (!m) { melde('Bestand des Lagerplaners oder Zeitraum fehlt'); return; }
    aendere(function (P) {
      var pb = P.preise.filter(function (p) { return p.id === LAGER_PB; })[0]; pb.mengen = m;
      if (pb.name === 'Lagerung je Palettenplatz und Monat') pb.name = 'Lagerung je belegtem Palettenplatz und Monat';
    }, 'Preisbaustein Lagerung auf Mittelbestand umgestellt');
    melde('Preisbaustein Lagerung rechnet jetzt mit ' + vtLagerText(q));
  };
  // Auf sechs Stellen gerundet; den Rundungsrest trägt der größte Anteil, damit 100 % genau 100 % bleiben
  function festeAnteile(anteile) {
    var a = {}, ids = Object.keys(anteile).filter(function (pb) { return anteile[pb] > 1e-9; }), voll = 0, rund = 0, max = null;
    ids.forEach(function (pb) { a[pb] = Math.round(anteile[pb] * 1e6) / 1e6; voll += anteile[pb]; rund += a[pb]; if (max === null || a[pb] > a[max]) max = pb; });
    if (max !== null) a[max] = Math.round((a[max] + Math.round(voll * 1e6) / 1e6 - rund) * 1e6) / 1e6;
    return a;
  }
  AKTIONEN['vt-loesen'] = function (t) {
    var id = t.getAttribute('data-id'), r = ok() && S.R.verteilungSchluessel && S.R.verteilungSchluessel[id];
    if (!r) { melde('Die Anteile stehen erst nach einer gültigen Rechnung fest'); return; }
    aendere(function (P) {
      var v = P.verteilung[id]; delete v.schluessel; delete v.wie; delete v.korrektur; delete v.quelle;
      v.anteile = festeAnteile(r.anteile);
    }, 'Schlüssel gelöst: feste Anteile');
  };
  function vtGleichZiele() { return (S.P.preise || []).filter(function (p) { var kt = ktVon(p.id); return kt ? kt.imLaufzeitumsatz && kt.menge > 0 : true; }); }
  function vtGleichAnteile(ziele) {
    var a = {}, n = ziele.length, q = Math.round(1 / n * 1e6) / 1e6;
    ziele.forEach(function (p, i) { a[p.id] = i === n - 1 ? Math.round((1 - q * (n - 1)) * 1e6) / 1e6 : q; });
    return a;
  }
  function kuerze(s, n) { s = String(s); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  AKTIONEN['vt-filter'] = function (t) { S.filter.vtOffen = !S.filter.vtOffen; zeichne(); };
  AKTIONEN['vt-grp'] = function (t) { var g = 'vt-' + t.getAttribute('data-g'); S.offen[g] = S.offen[g] === false; zeichne(); };
  // U15: Rest auf 100 % – der fehlende Anteil geht an die leeren Ziele (gleich verteilt), sonst an den größten Anteil
  function vtRestAnteile(v, ziele) {
    var a = {}, s = 0; Object.keys(v.anteile || {}).forEach(function (id) { a[id] = v.anteile[id] || 0; s += a[id]; });
    if (v.korrektur) Object.keys(v.korrektur).forEach(function (id) { s += v.korrektur[id] || 0; });
    var rest = Math.round((1 - s) * 1e6) / 1e6; if (!(rest > 0)) return null;
    var leer = ziele.filter(function (p) { return !(a[p.id] > 0); });
    if (leer.length) { var q = Math.round(rest / leer.length * 1e6) / 1e6; leer.forEach(function (p, i) { a[p.id] = i === leer.length - 1 ? Math.round((rest - q * (leer.length - 1)) * 1e6) / 1e6 : q; }); }
    else { var gr = Object.keys(a).sort(function (x, y) { return a[y] - a[x]; })[0]; if (!gr) return null; a[gr] = Math.round((a[gr] + rest) * 1e6) / 1e6; }
    return a;
  }
  AKTIONEN['vt-rest'] = function (t) {
    var id = t.getAttribute('data-id'), v = (S.P.verteilung || {})[id];
    var a = v && vtRestAnteile(v, vtGleichZiele());
    if (!a) { melde('Kein Rest zu verteilen'); return; }
    aendere(function (P) { P.verteilung[id].anteile = a; delete P.verteilung[id].quelle; }, 'Verteilung: Rest auf 100 %');
  };
  AKTIONEN['vt-gleich'] = function (t) {
    var id = t.getAttribute('data-id'), ziele = vtGleichZiele();
    if (!ziele.length) { melde('Kein Preisbaustein mit Planmenge'); return; }
    aendere(function (P) {
      var v = (P.verteilung = P.verteilung || {})[id] = P.verteilung[id] || {};
      v.anteile = vtGleichAnteile(ziele);
      delete v.treiber; delete v.schluessel; delete v.wie; delete v.quelle;
    }, 'Verteilung gleichmäßig');
  };

  // ───── Preisblatt ─────
  ANSICHTEN.preisblatt = function () {
    var R = ok() ? S.R : null, sel = S.sel.preisblatt;
    var h = ansichtKopf(REG_BY.preisblatt, 'Preise je Baustein aus Kosten, Zuschlägen und Verteilung.',
      '<button type="button" class="btn" data-act="csv-preisblatt">Als CSV</button>');
    if (!R) return h + '<div class="card"><p class="leer-text">Rechnung gesperrt, siehe Prüfungen.</p></div>';
    var L = R.laufzeitumsatz, liste = R.kostentraeger;
    h += '<div class="card"><div class="tw"><table class="tb"><thead><tr><th>Preisbaustein</th><th>Abrechnung</th><th class="z">Menge Laufzeit</th><th class="z" title="Selbstkosten je Einheit">Kosten/<wbr>Einheit</th><th class="z">Preis</th><th class="z" title="Teil des Preises für Kosten, die bei anderer Menge bleiben: Fixanteile der Verteilung, angefangene Stellen und Mindestbesetzung">fixer Preisteil</th><th class="z" title="Teil des Preises für Kosten, die der Menge folgen">variabler Preisteil</th><th class="z">Umsatz</th></tr></thead><tbody>';
    liste.forEach(function (p) {
      var jeJahr = R.jahre.some(function (j) { return p.preise[j] !== p.preis && p.preise[j] !== null; });
      var getr = p.imLaufzeitumsatz ? '' : ' <span class="chip gelb">' + esc({ abruf: 'Abruf', unverbindlich: 'unverbindlich', alternative: 'Alternative', option: 'Option' }[p.getrennt] || p.getrennt) + '</span>';
      h += wahlZeile('preisblatt', p.id, sel, '<td class="name">' + esc(p.name) + getr + (p.quelle !== 'kalkulation' ? ' <span class="chip' + (p.quelle === 'hand' || p.quelle === 'staffel' ? ' abw' : '') + '">' + esc(TEXTE.quelle[p.quelle]) + '</span>' : '') + '</td>' +
        '<td>' + esc(TEXTE.art[p.art] || p.art) + (p.einheit ? ' · ' + esc(p.einheit) : '') + '</td><td class="z">' + zahl(p.menge, p.menge % 1 ? 1 : 0) + '</td><td class="z">' + euroPreis(p.selbstkosten.jeEinheit, p) + '</td>' +
        '<td class="z"><b>' + euroPreis(p.preis, p) + '</b>' + (jeJahr ? '<span class="sub">' + R.jahre.map(function (j) { return j + ': ' + euroPreis(p.preise[j], p); }).join('<br>') + '</span>' : '') + '</td>' +
        '<td class="z">' + euroPreis(p.preisFix, p) + '</td><td class="z">' + euroPreis(p.preisVariabel, p) + '</td><td class="z">' + euro(p.umsatz) + (p.imLaufzeitumsatz && L.angebot ? '<span class="sub">' + pct(p.umsatz / L.angebot) + '</span>' : '') + '</td>');
    });
    h += '</tbody><tfoot><tr><td colspan="7">Laufzeitumsatz <span class="dim">· Walkaway (Preis ohne Verhandlungsaufschlag) ' + euro(L.walkaway) + '</span></td><td class="z">' + euro(L.angebot) + '</td></tr></tfoot></table></div>' +
      '<p class="hinweis tt">Fixer und variabler Preisteil beziehen sich auf den kalkulierten Preis. Zeile wählen für Rechenweg, Kostenarten und Preis-Mengen-Kurve.</p></div>';
    var p = liste.filter(function (x) { return x.id === sel; })[0];
    if (p) h += preisDetail(p);
    return h + deckungTabelle();
  };
  // Anteile der Gleitklausel wie im Kern: Übersteuerung aus preisformel, sonst je Preisbaustein
  function gkPersonal(p) { var F = S.P.preisformel || {}; return typeof F.personalanteil === 'number' ? F.personalanteil : p.personalanteil || 0; }
  function gkFest(p) { var F = S.P.preisformel || {}; return Math.max(0, Math.min(1 - gkPersonal(p), typeof F.festanteil === 'number' ? F.festanteil : p.festanteil || 0)); }
  function rechenwegVerweis(p) {
    if (p.quelle === 'staffel') return 'Staffel ' + esc(STAFFEL_ART[p.staffel.art]) + ': ' + esc(staffelText(p.staffel, p)) + '. Im Mittel des ersten Jahres <b>' + euroPreis(p.preis, p) + '</b>; kalkuliert wären ' + euroPreis(p.preisKalkuliert, p) + '.';
    return p.quelle === 'bezug' ? 'Preis aus Bezug auf einen anderen Preisbaustein (Anteil und Aufschlag), kalkuliert wären ' + euroPreis(p.preisKalkuliert, p) + '.' : '';
  }
  function bandTabelle(p) {
    return (p.baender && p.baender.length ? '<h3 style="margin-top:12px">Bandpreise</h3><div class="tw"><table class="tb"><thead><tr><th>Band</th><th class="z" title="' + BAND_TEXT + '">Preis</th><th class="z" title="Menge im Band mit dem höchsten Stückpreis">bei Menge</th><th class="z" title="Preis ohne Verhandlungsaufschlag">Walkaway</th></tr></thead><tbody>' + p.baender.map(function (b) { return '<tr><td>' + pct(b.von, 0) + ' – ' + pct(b.bis, 0) + '</td><td class="z">' + euroPreis(b.preis, p) + '</td><td class="z">' + (istZahl(b.massgeblichBei) ? pct(b.massgeblichBei, 0) : '–') + '</td><td class="z">' + euroPreis(b.preisWalkaway, p) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '');
  }
  function preisDetail(p) {
    var h = '<div class="card detail"><div class="card-kopf"><h3>' + esc(p.name) + ' · Preis</h3><div class="aktionen">' + (p.auto ? '' : '<button type="button" class="btn klein" data-go="preise" data-sel="' + esc(p.id) + '">Baustein bearbeiten</button>') + '<button type="button" class="ib" data-act="zu" data-view="preisblatt" aria-label="Detail schließen">✕</button></div></div>';
    h += '<div class="kacheln">' + kachel('Menge Laufzeit', zahl(p.menge, p.menge % 1 ? 1 : 0), esc(p.einheit || TEXTE.art[p.art])) + kachel('Selbstkosten je Einheit', euroPreis(p.selbstkosten.jeEinheit, p), 'fix ' + euroPreis(p.selbstkosten.fixJeEinheit, p)) +
      kachel('Preis', euroPreis(p.preis, p), esc(TEXTE.regel[p.preisregel] || p.preisregel)) + kachel('Walkaway', euroPreis(p.preisWalkaway, p), 'Preis ohne Verhandlungsaufschlag') + kachel('Personalanteil', pct(p.personalanteil), 'an den Selbstkosten') +
      kachel('Umsatz', euro(p.umsatz), p.imLaufzeitumsatz ? 'im Laufzeitumsatz' : 'nicht im Laufzeitumsatz', !p.imLaufzeitumsatz) + '</div>';
    var rw;
    if (p.quelle === 'kalkulation') rw = 'Preis = kalkulierter Umsatz mit Verhandlung <code>' + euro(p.umsatzKalkuliert, 2) + '</code> ÷ Menge <code>' + zahl(p.menge, 2).replace(/,00$/, '') + '</code> = ' + euro(p.preisKalkuliert, Math.max(4, p.stellen + 2)) + ' → gerundet auf ' + p.stellen + ' Stellen <b>' + euroPreis(p.preis, p) + '</b>' +
      (p.preisregel === 'gleitklausel' ? '<br>Gleitend: Basispreis × Index je Jahr, Summe über die Laufzeit wie kalkuliert. Index = Festanteil ' + pct(gkFest(p)) + ' + Personalanteil ' + pct(gkPersonal(p)) + ' × Lohnindex + ' + pct(Math.max(0, 1 - gkFest(p) - gkPersonal(p))) + ' × Inflationsindex' + (p.index ? ' (' + Object.keys(p.index).map(function (j) { return j + ': ' + zahl(p.index[j], 4); }).join(', ') + ')' : '') + '.' :
       p.preisregel === 'kunde' ? '<br>Gleitend: Basispreis × Index je Jahr, Summe über die Laufzeit wie kalkuliert.' : p.preisregel === 'jahr' ? '<br>Preis je Jahr: Umsatz des Jahres ÷ Menge des Jahres.' : '');
    else if (p.quelle === 'hand') rw = 'Preis von Hand: <b>' + euroPreis(p.preis, p) + '</b>; kalkuliert wären ' + euroPreis(p.preisKalkuliert, p) + '. Begründung: ' + (p.begruendung ? esc(p.begruendung) : '<span class="neg">fehlt</span>');
    else rw = rechenwegVerweis(p) || 'Abruf: AG-Lohn der Funktion × (1 + Gemeinkostenzuschlag ' + pct(p.gemeinkosten || 0) + ') mit den Zuschlägen im Hundert des Personals je geleisteter Stunde (Vollkosten).';
    h += '<details class="rw" open><summary>Rechenweg</summary><div class="rechenweg">' + rw + '</div></details>';
    var ka = Object.keys(p.kostenarten || {}).filter(function (b) { return p.kostenarten[b]; }), ks = summe(ka.map(function (b) { return p.kostenarten[b]; }));
    h += '<div class="zwei" style="margin-top:12px"><div><h3>Preis-Mengen-Kurve</h3>' + kurve(p) + '</div><div><h3>Kostenarten</h3>' + (ka.length ? '<div class="tw"><table class="tb"><thead><tr><th>Kostenblock</th><th class="z">Selbstkosten</th><th class="z">Anteil</th></tr></thead><tbody>' +
      ka.map(function (b) { return '<tr><td>' + esc(TEXTE.block[b] || b) + '</td><td class="z">' + euro(p.kostenarten[b]) + '</td><td class="z">' + pct(p.kostenarten[b] / ks) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="leer-text">Keine Kosten verteilt.</p>') +
      bandTabelle(p) +
      '</div></div></div>';
    return h;
  }
  // Preis-Mengen-Kurve: kalkulierter Preis und Selbstkosten je Einheit bei 80–120 % der Planmenge dieses Bausteins
  var kurvenCache = {};
  function kurvenDaten(p) {
    var key = p.id + '|' + JSON.stringify(S.P);
    if (kurvenCache.key === key) return kurvenCache.d;
    var d = [];
    for (var f = 0.8; f <= 1.2001; f += 0.05) {
      var m = {}; m[p.id] = Math.round(f * 100) / 100;
      var r = K.rechne(S.P, { mengen: m }), x = r.gesperrt || !r.szenario ? null : r.szenario.kostentraeger[p.id];
      if (x && x.preisKalkuliert !== null) d.push({ f: Math.round(f * 100) / 100, preis: x.preisKalkuliert, sk: x.selbstkostenJeEinheit });
    }
    kurvenCache = { key: key, d: d };
    return d;
  }
  function kurve(p) {
    if (!(p.menge > 0) || p.quelle !== 'kalkulation') return '<p class="leer-text">Nur für kalkulierte Preise mit Planmenge.</p>';
    var d = kurvenDaten(p);
    if (d.length < 2) return '<p class="leer-text">Keine Kurve: Rechnung bei anderer Menge nicht möglich.</p>';
    var W = 460, H = 230, l = 62, r = 118, o = 14, u = 32, ys = d.map(function (x) { return x.preis; }).concat(d.map(function (x) { return x.sk; }), [p.preis]);
    var ymin = Math.min.apply(null, ys), ymax = Math.max.apply(null, ys), pad = (ymax - ymin) * 0.12 || ymax * 0.1 || 1; ymin = Math.max(0, ymin - pad); ymax += pad;
    var X = function (f) { return l + (f - 0.8) / 0.4 * (W - l - r); }, Y = function (v) { return o + (1 - (v - ymin) / (ymax - ymin)) * (H - o - u); };
    var ticks = [], st = achsenSchritt((ymax - ymin) / 4);
    for (var t = Math.ceil(ymin / st) * st; t <= ymax; t += st) ticks.push(t);
    var dez = st < 1 ? 2 : 0;
    var lin = function (k) { return d.map(function (x, i) { return (i ? 'L' : 'M') + X(x.f).toFixed(1) + ' ' + Y(x[k]).toFixed(1); }).join(' '); };
    var last = d[d.length - 1], first = d[0];
    var svg = '<svg class="kurve" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Preis-Mengen-Kurve ' + esc(p.name) + ': kalkulierter Preis von ' + euroPreis(first.preis, p) + ' bei 80 % bis ' + euroPreis(last.preis, p) + ' bei 120 % der Planmenge">';
    ticks.forEach(function (t) { svg += '<line class="ax" x1="' + l + '" x2="' + (W - r) + '" y1="' + Y(t).toFixed(1) + '" y2="' + Y(t).toFixed(1) + '"/><text x="' + (l - 6) + '" y="' + (Y(t) + 4).toFixed(1) + '" text-anchor="end">' + zahl(t, dez) + ' €</text>'; });
    [0.8, 0.9, 1, 1.1, 1.2].forEach(function (f) { svg += '<text x="' + X(f).toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle">' + zahl(f * 100, 0) + ' %</text>'; });
    svg += '<line class="hundert" x1="' + X(1) + '" x2="' + X(1) + '" y1="' + o + '" y2="' + (H - u) + '"/>';
    // Angebotspreis als Bezugslinie
    svg += '<line class="ref" x1="' + l + '" x2="' + (W - r) + '" y1="' + Y(p.preis).toFixed(1) + '" y2="' + Y(p.preis).toFixed(1) + '"/><text class="lab" x="' + (W - r + 6) + '" y="' + (Y(p.preis) + 4).toFixed(1) + '">Angebot ' + euroPreis(p.preis, p) + '</text>';
    svg += '<path class="l-preis" d="' + lin('preis') + '"/>';
    svg += '<path class="l-sk" d="' + lin('sk') + '"/>';
    var ly1 = Y(last.preis), ly2 = Y(last.sk); if (Math.abs(ly1 - ly2) < 13) { if (ly1 < ly2) { ly1 -= 6; ly2 += 6; } else { ly1 += 6; ly2 -= 6; } }
    if (Math.abs(ly1 - Y(p.preis)) < 12) ly1 += ly1 > Y(p.preis) ? 8 : -8;
    svg += '<circle class="end preis" cx="' + X(last.f) + '" cy="' + Y(last.preis) + '" r="4"/><circle class="end sk" cx="' + X(last.f) + '" cy="' + Y(last.sk) + '" r="4"/>';
    svg += '<text class="lab" x="' + (X(last.f) + 8) + '" y="' + (ly1 + 4).toFixed(1) + '">' + euroPreis(last.preis, p) + '</text><text class="lab" x="' + (X(last.f) + 8) + '" y="' + (ly2 + 4).toFixed(1) + '">' + euroPreis(last.sk, p) + '</text>';
    var bw = (W - l - r) / (d.length - 1);
    d.forEach(function (x) { svg += '<rect x="' + (X(x.f) - bw / 2).toFixed(1) + '" y="' + o + '" width="' + bw.toFixed(1) + '" height="' + (H - o - u) + '" tabindex="0" data-dia="' + esc(euroPreis(x.preis, p) + '|Menge ' + zahl(x.f * 100, 0) + ' % der Planung|Selbstkosten ' + euroPreis(x.sk, p) + ' je Einheit|kalkulierter Preis ' + euroPreis(x.preis, p)) + '"/>'; });
    svg += '</svg>';
    var lo = d[0], hi = d[d.length - 1];
    return '<div class="legende"><span><i class="r0"></i>kalkulierter Preis</span><span><i class="r1"></i>Selbstkosten je Einheit (gestrichelt)</span><span><i class="ref"></i>Angebotspreis</span></div>' + svg +
      '<p class="hinweis">Menge dieses Bausteins in % der Planung, übrige Mengen wie geplant. Bei 80 % läge der kalkulierte Preis bei ' + euroPreis(lo.preis, p) + ' (' + vorz(lo.preis / p.preisKalkuliert - 1) + '), bei 120 % bei ' + euroPreis(hi.preis, p) + ' (' + vorz(hi.preis / p.preisKalkuliert - 1) + '): Der Fixanteil wird auf weniger oder mehr Einheiten umgelegt.</p>';
  }
  function achsenSchritt(x) { var e = Math.pow(10, Math.floor(Math.log10(x || 1))), m = x / e; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * e; }
  function vorz(v) { return (v > 0 ? '+' : v < 0 ? '−' : '±') + zahl(Math.abs(v) * 100, 1) + ' %'; }
