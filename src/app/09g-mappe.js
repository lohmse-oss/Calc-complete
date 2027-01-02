  // ───── Projektmappe ─────
  // Gemeinsamer Ordner mit den freigegebenen Ständen der Planungswerkzeuge (Baustein src/pzt/mappe.js, derselbe wie im
  // Prozesszeitentool, im Lagerplaner und im Leitstand). Die Kalkulation liest: Sie zeigt je Übergabe (auch die Vorgaben des Leitstands) den neuesten Stand der Mappe, ob er neuer ist
  // als die letzte Übernahme, und übernimmt ihn über den bekannten Dialog mit Abgleich. Sie gibt ihr Ergebnis frei (Format
  // kalk-ergebnis, src/ergebnis.js, ENTSCHEIDUNGEN Nr. 56), das der Leitstand anzeigt.
  var MP = window.PZMAPPE, ARBEIT = window.PZARBEIT, ERG = window.PZKALKERG;
  var MAPPE = null;          // offene Mappe { name, handle | null, eintraege, fehler }
  var MAPPE_GEMERKT = null;  // gemerkter Ordner, den der Browser erst nach einem Klick wieder öffnet
  var MAPPE_DANACH = null;   // was nach dem Einlesen folgt (Auswahl ohne geöffnete Kalkulation)

  // Neueste Stände der Mappe: Vorgaben des Leitstands, Übergabe des Lagerplaners je Standort, Übergabe des Prozesszeitentools
  function mappeStaende() {
    if (!MAPPE) return [];
    var L = [], pzt = MP.massgeblich(MAPPE.eintraege, 'pzt-uebergabe'), ls = MP.neueste(MAPPE.eintraege, 'ls-vorgaben'), so = {};
    if (ls) L.push(ls);
    function standort(e) { var p = e.daten.projekt, s = p && typeof p === 'object' ? p.standort : null; return s && typeof s === 'object' ? s : {}; }
    MAPPE.eintraege.forEach(function (e) {
      if (e.format !== 'lp-uebergabe') return;
      var k = typeof standort(e).id === 'string' ? standort(e).id : '';
      if (!so[k]) { so[k] = 1; L.push(MP.massgeblich(MAPPE.eintraege, 'lp-uebergabe', k) || e); }
    });
    if (pzt) L.push(pzt);
    return L.map(function (e, i) {
      var n = typeof standort(e).name === 'string' ? standort(e).name : '';
      return { i: i, e: e, quelle: UE.erkenne(e.daten), titel: e.titel + (n ? ' · ' + n : ''), stand: mappeStandZu(e) };
    });
  }
  function mappeGeaendert() { if (S.P) pruefenNeu(); zeichne(); }
  function mappeLesen(laut) {
    if (!MAPPE) return Promise.resolve();
    var m = MAPPE;
    return ARBEIT.mit('Projektmappe wird gelesen', function (a) { return MP.lies(m, function (n, alle) { a.stand(n + ' von ' + alle); }); })
      .then(function (r) { m.eintraege = r.eintraege; m.fehler = r.fehler; }, function (e) { m.eintraege = m.eintraege || []; m.fehler = ['Der Ordner ist nicht lesbar: ' + (e && e.message || e)]; })
      .then(function () {
        if (MAPPE !== m) return;   // inzwischen einen anderen Ordner gewählt
        mappeGeaendert(); arbeitLesen(m);
        var n = mappeStaende().filter(function (x) { return x.stand === 'neu'; }).length;
        if (laut) melde('Projektmappe „' + MAPPE.name + '“: ' + (MAPPE.eintraege.length ? anz(mappeStaende().length, 'Übergabe', 'Übergaben') + (n ? ', ' + n + ' neu' : '') : 'noch keine Übergabe'));
        var d = MAPPE_DANACH; MAPPE_DANACH = null; if (d) d();
      });
  }
  function mappeSetzen(m, laut) { MAPPE = m; MAPPE.eintraege = []; MAPPE.fehler = []; MAPPE_GEMERKT = null; return mappeLesen(laut); }
  // Neue Kalkulation ohne Übergabe: Die Mappe des vorigen Projekts wird gelöst, damit nichts daraus übernommen oder dorthin freigegeben wird
  function mappeLoesen() { if (MAPPE) MAPPE_GEMERKT = MAPPE.handle || null; MAPPE = null; }
  function mappeWaehlen() {
    return MP.waehle().then(function (m) { if (m) return mappeSetzen(m, true); MAPPE_DANACH = null; return null; },
      function () { $('#file-mappe').click(); });   // ohne Ordnerzugriff des Browsers: Dateiauswahl des Ordners
  }
  // Übergabe für eine neue Kalkulation: Ist eine Mappe mit Ständen verbunden, stehen diese zuerst, die Datei bleibt als zweiter Weg
  function uebergabeWaehlen() {
    if (MAPPE && mappeStaende().length) { mappeNeueAkte(); return; }
    S.neuAusUebergabe = true; $('#file-ue').click();
  }
  // Aus einem Stand der Mappe eine neue Kalkulation beginnen
  function mappeOhneAkte() { arbeitAnbieten(mappeNeueAkte); }
  function mappeNeueAkte() {
    var L = mappeStaende();
    if (!L.length) { frage('Projektmappe „' + MAPPE.name + '“', '<p>In diesem Ordner liegen noch keine Vorgaben des Leitstands und keine Übergabe des Prozesszeitentools oder des Lagerplaners.</p>'); return; }
    frage('Projektmappe „' + MAPPE.name + '“', '<p>Neue Kalkulation aus einem Stand der Mappe beginnen:</p><ul>' + L.map(function (x) { return '<li>' + esc(x.titel) + ' vom ' + esc(MP.wann(x.e.zeit)) + (x.e.von ? ', von ' + esc(x.e.von) : '') + '</li>'; }).join('') + '</ul>',
      (L.length > 1 ? [{ wert: 'alle', text: 'Alle nacheinander', prim: true }] : []).concat(L.map(function (x, i) { return { wert: i, text: x.titel, prim: L.length === 1 }; }), [{ wert: 'datei', text: 'Datei wählen …' }, { wert: null, text: 'Abbrechen' }]))
      .then(function (i) { if (i === null) return; S.neuAusUebergabe = true; if (i === 'datei') { $('#file-ue').click(); return; } if (i === 'alle') { mappeAllesNeue(); return; } uebergabe(L[i].e.daten, L[i].e.name); });
  }
  AKTIONEN['mappe-waehlen'] = function () { mappeWaehlen(); };
  AKTIONEN['mappe-gemerkt'] = function () {
    var hd = MAPPE_GEMERKT; if (!hd) return;
    MP.oeffne(hd, true).then(function (m) { if (m) return mappeSetzen(m, true); melde('Der Ordner „' + hd.name + '“ ist nicht erreichbar oder der Zugriff wurde nicht erteilt.'); return null; }, function () { melde('Der Ordner „' + hd.name + '“ ist nicht erreichbar.'); });
  };
  AKTIONEN['mappe-neu'] = function () { if (MAPPE && MAPPE.handle) mappeLesen(true); else $('#file-mappe').click(); };
  AKTIONEN['mappe-nimm'] = function (t) { var x = mappeStaende()[+t.getAttribute('data-i')]; if (x) uebergabe(x.e.daten, x.e.name); };
  AKTIONEN['mappe-oeffnen'] = function () {
    if (S.P) { geheZu('uebernahme'); if (!MAPPE && !MAPPE_GEMERKT) mappeWaehlen(); return; }
    if (MAPPE) { mappeOhneAkte(); return; }
    MAPPE_DANACH = mappeOhneAkte;
    if (MAPPE_GEMERKT) AKTIONEN['mappe-gemerkt'](); else mappeWaehlen();
  };
  $('#file-mappe').addEventListener('change', function () {
    var fs = Array.prototype.slice.call(this.files || []); this.value = '';
    if (!fs.length) { MAPPE_DANACH = null; melde('Der gewählte Ordner ist leer.'); return; }
    mappeSetzen(MP.ausDateien(fs), true);
  });
  $('#file-mappe').addEventListener('cancel', function () { MAPPE_DANACH = null; });

  // ───── Ergebnis der Kalkulation freigeben ─────
  function ergebnisJetzt() {
    if (!ok()) return null;
    var L = freigabePunkte().begruendet;
    try { return ERG.ergebnis(S.P, S.R, { werkzeug: 'Kalkulationstool ' + VERSION, begruendung: L.length ? begruendungText(L) : '' }); } catch (e) { return null; }
  }
  // Letzte Freigabe des Ergebnisses in der Mappe und ob sie dem Arbeitsstand entspricht
  function ergebnisStand() {
    var e = MAPPE ? MP.neueste(MAPPE.eintraege, ERG.FORMAT) : null, d = e && ergebnisJetzt();
    return { e: e, gleich: !!(e && d && (ERG.vergleichbar(e.daten) === ERG.vergleichbar(d) || abgabeGleich(e.daten))) };
  }
  // Ohne Stundenlohn ist das Personal kostenlos gerechnet: Ein solches Ergebnis verlässt das Werkzeug nicht
  function ergebnisSperre() {
    if (!ok()) return 'Die Kalkulation ist gesperrt; erst die Fehler in den Prüfungen beheben.';
    return tarifSperre(S.R);
  }
  function tarifSperre(R) {
    var z = R.ueberleitung.zeilen.filter(function (x) { return x.art === 'tarif'; })[0];
    return z ? z.text + '. Erst den Stundenlohn eintragen.' : '';
  }
  function ergebnisFreigeben() {
    var sperre = ergebnisSperre(); if (sperre) { melde(sperre); return Promise.resolve(null); }
    return anderesErgebnis(ergebnisStand).then(function (e) {
      if (!e) return true;
      return frage('Anderes Ergebnis in der Projektmappe', anderesErgebnisText(e, ergebnisJetzt()), [{ wert: true, text: 'Trotzdem freigeben' }, { wert: null, text: 'Abbrechen', prim: true }]);
    }).then(function (ja) { return ja ? mitBegruendung(ergebnisAblegen) : null; });
  }
  function ergebnisAblegen() {
    var d = ergebnisJetzt();
    if (!d) { melde('Die Kalkulation ist gesperrt; erst die Fehler in den Prüfungen beheben.'); return Promise.resolve(null); }
    return ergebnisSchreiben(d).then(function (r) { melde(r.text, r.ok ? { text: SUITE.knopfText('leitstand'), suite: 'leitstand' } : null); return r; });
  }
  // Zuerst der Arbeitsstand, dann das Ergebnis: Es nennt die Datei, aus der es stammt (Nr. 115). r.text = Meldung
  function ergebnisSchreiben(d) {
    var mit = '', meta = S.meta;
    return arbeitMitFreigabe().then(function (t) {
      mit = t; if (MAPPE && MAPPE.handle && meta.datei) d.datei = meta.datei;
      return ARBEIT.mit('Ergebnis wird freigegeben', function () { return MP.gibFrei(MAPPE && MAPPE.handle ? MAPPE : null, d, { von: MP.kuerzelLesen(), werkzeug: 'Kalkulationstool' }); });
    }).then(function (r) {
      if (r.ok) {
        meta.ergebnis = r.daten.freigabe.zeit; entwurfSichern();
        r.text = 'Ergebnis in die Projektmappe „' + MAPPE.name + '“ freigegeben: ' + r.pfad + '.' + mit;
        return mappeLesen(false).then(function () { return r; });
      }
      herunterladen(r.name, r.inhalt, 'application/json');
      r.text = r.grund === 'kein-ordner' ? 'Ohne Ordner mit Schreibzugriff: Ergebnis als ' + r.name + ' heruntergeladen. Die Datei in den Unterordner freigaben der Mappe legen.' : 'Freigabe nicht möglich (' + r.meldung + '): Ergebnis als ' + r.name + ' heruntergeladen.';
      return r;
    });
  }
  AKTIONEN['mappe-ergebnis'] = function () { ergebnisFreigeben(); };
  document.addEventListener('change', function (ev) { if (ev.target && ev.target.id === 'mappe-kuerzel') ev.target.value = MP.kuerzelSetzen(ev.target.value); });
  // Nach der Freigabe geht es im Leitstand weiter (src/pzt/suite.js)
  function leitstandKnopf() { return '<button type="button" class="btn klein prim" data-suite="leitstand">' + esc(SUITE.knopfText('leitstand')) + '</button>'; }
  // Eigene Zeile der Tabelle: letzte Freigabe des Ergebnisses und Knopf zum Freigeben
  function ergebnisZeile() {
    var st = ergebnisStand(), e = st.e, sperre = ergebnisSperre(), rechnet = !sperre;
    var chip = !rechnet ? '<span class="chip" title="' + esc(sperre) + '">gesperrt</span>'
      : !e ? '<span class="chip">noch nicht freigegeben</span>' : st.gleich ? '<span class="chip ok">' + (e.daten.abgabe ? 'abgegeben, ' : '') + 'entspricht dem Arbeitsstand</span>' : '<span class="chip gelb">weicht vom Arbeitsstand ab</span>';
    return '<tr data-mappe="' + ERG.FORMAT + '"><td class="name">' + esc(MP.FORMATE[ERG.FORMAT]) + '<span class="sub">' + (e ? esc(e.pfad) : 'für den Leitstand: Management-Summary, OtO-Werte, GuV je Jahr, Preise') + '</span></td>' +
      '<td>' + (e && e.von ? esc(e.von) : '–') + '</td><td>' + (e ? esc(MP.wann(e.zeit)) : '–') + '</td><td>' + chip + '</td>' +
      '<td class="c"><button type="button" class="btn klein' + (rechnet && !st.gleich ? ' prim' : '') + '" data-act="mappe-ergebnis"' + (rechnet ? '' : ' disabled') + ' title="Legt das Ergebnis als neue Datei in den Unterordner freigaben. Der Leitstand zeigt es an.">Ergebnis freigeben</button>' + (st.gleich ? ' ' + leitstandKnopf() : '') + '</td></tr>';
  }

  var MAPPE_STAND = { neu: '<span class="chip gelb">neu</span>', uebernommen: '<span class="chip ok">übernommen</span>', aelter: '<span class="chip" title="In der Kalkulation liegt schon ein jüngerer Stand.">älter als die Übernahme</span>',
    unklar: '<span class="chip" title="Die Datei wurde ohne Freigabe in den Ordner gelegt; ihr Alter lässt sich nicht mit der letzten Übernahme vergleichen.">ohne Freigabe abgelegt</span>' };
  function mappeKarte() {
    var h = '<div class="card" id="mappe-karte"><div class="card-kopf"><h3>Projektmappe</h3><div class="aktionen">';
    if (!MAPPE) {
      return h + (MAPPE_GEMERKT ? '<button type="button" class="btn klein prim" data-act="mappe-gemerkt">Ordner „' + esc(MAPPE_GEMERKT.name) + '“ öffnen</button>' : '') +
        '<button type="button" class="btn klein" data-act="mappe-waehlen">Ordner wählen …</button></div></div>' +
        '<p class="hinweis tt">Gemeinsamer Ordner des Projekts, zum Beispiel der synchronisierte SharePoint-Ordner. Leitstand, Lagerplaner und Prozesszeitentool legen ihre freigegebenen Stände dort im Unterordner freigaben ab. Die Kalkulation zeigt, welcher Stand neu ist, und übernimmt ihn mit dem Abgleich.</p>' +
        '<p class="leer-text">Noch kein Ordner gewählt.</p></div>';
    }
    var L = mappeStaende();
    var neue = mappeNeues().length;
    h += '<span class="chip" data-mappe-ordner="1">Ordner „' + esc(MAPPE.name) + '“' + (MAPPE.handle ? '' : ' · nur gelesen') + '</span>' +
      (neue > 1 ? '<button type="button" class="btn klein prim" data-act="mappe-alles" title="Zeigt nacheinander die Änderungen jedes neuen Stands">Alles Neue übernehmen …</button>' : '') +
      '<button type="button" class="btn klein" data-act="mappe-neu" title="Liest den Ordner erneut, zum Beispiel nach einer Freigabe der Planung.">Neu einlesen</button>' +
      '<label class="mappe-kuerzel" title="Steht in Ihren Freigaben, zum Beispiel Ihre Initialen">Kürzel <input type="text" id="mappe-kuerzel" maxlength="8" size="6" value="' + esc(MP.kuerzelLesen()) + '" autocomplete="off"></label>' +
      '<button type="button" class="btn klein" data-act="mappe-waehlen">Anderen Ordner wählen …</button></div></div>';
    h += '<div class="tw"><table class="tb" id="mappe-tab"><thead><tr><th>Stand</th><th>von</th><th>freigegeben</th><th>in der Kalkulation</th><th><span class="sr-only">Aktion</span></th></tr></thead><tbody>' +
      L.map(function (x) {
        return '<tr data-mappe="' + esc(x.e.format) + '"><td class="name">' + esc(x.titel) + '<span class="sub">' + esc(x.e.pfad) + '</span></td><td>' + (x.e.von ? esc(x.e.von) : x.e.freigegeben ? '–' : 'von Hand abgelegt') + '</td><td>' + esc(MP.wann(x.e.zeit)) + '</td><td>' + (MAPPE_STAND[x.stand] || verzichtChip(x)) + '</td>' +
          '<td class="c"><button type="button" class="btn klein' + (x.stand === 'neu' ? ' prim' : '') + '" data-act="mappe-nimm" data-i="' + x.i + '">' + (x.stand === 'uebernommen' ? 'Erneut übernehmen …' : 'Übernehmen …') + '</button></td></tr>';
      }).join('') + ergebnisZeile() + '</tbody></table></div>';
    if (!L.length) h += '<p class="leer-text">In diesem Ordner liegen noch keine Vorgaben des Leitstands und keine Übergabe des Prozesszeitentools oder des Lagerplaners.</p>';
    h += arbeitZeile();
    if (MAPPE.fehler.length) h += '<p class="hinweis">Nicht lesbar: ' + MAPPE.fehler.map(esc).join('; ') + '</p>';
    return h + '</div>';
  }
  // Prüfungen: ein neuerer Stand in der Mappe heißt, die Kalkulation rechnet mit überholten Werten
  function mappePruefungen(add) {
    var Q = S.P.quellen || {}, er = ergebnisStand();
    if (er.e && !er.gleich && ok()) add('info', 'Projektmappe: Das freigegebene Ergebnis der Kalkulation (' + MP.wann(er.e.zeit) + ') entspricht nicht dem Arbeitsstand', 'uebernahme', 'Abgleich');
    vorgabenPruefungen(add);
    mappeStaende().forEach(function (x) {
      if (x.stand !== 'neu') return;
      add('gelb', 'Projektmappe: ' + x.titel + (Q[x.quelle] ? ' liegt in einem neueren Stand vor' : ' liegt vor und ist noch nicht übernommen') + ' (' + MP.wann(x.e.zeit) + (x.e.von ? ', von ' + x.e.von : '') + ')', 'uebernahme', 'Abgleich', { freigabe: true });
    });
  }
  // Beim Start: gemerkten Ordner öffnen, wenn der Browser das Leserecht noch führt; sonst bleibt er als Angebot in der Karte
  MP.gemerkt().then(function (hd) {
    if (!hd) return null;
    return MP.oeffne(hd, false).then(function (m) { if (m) return mappeSetzen(m, false); MAPPE_GEMERKT = hd; zeichne(); return null; });
  }).catch(function () { /* ohne gemerkten Ordner geht es ohne Mappe weiter */ });
