  /* Datei: Speichern (.calc.json), Öffnen, Neu, Beispiel, Export als CSV, Drucken und der Start der Oberfläche.
   * Diese Teildatei schließt den gemeinsamen Gültigkeitsbereich und muss die letzte bleiben. */
  function herunterladen(name, text, typ) {
    var b = new Blob([text], { type: typ }), a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  // Gemeinsamer Dateiname aller Werkzeuge: Kunde_Standort_Projekt_Kalkulation_<Inhalt>_JJJJ-MM-TT-hhmm (src/pzt/mappe.js)
  function dateiName(inhalt, endung) {
    var k = (S.P && S.P.kopf) || {};
    return window.PZMAPPE.dateiName({ kunde: k.kunde, standort: k.standort, name: titel() }, 'Kalkulation', inhalt) + endung;
  }
  function uhrzeit() { return new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); }

  function speichern() {
    if (!S.P) { melde('Keine Kalkulation offen'); return null; }
    if (arbeitInMappe()) return arbeitAblegen().then(melde);
    var d = SC.datei(S.P, dateiMeta()), name = dateiName('Projekt', ARBEIT_ENDUNG);
    herunterladen(name, JSON.stringify(d, null, 2), 'application/json');
    gespeichertVermerken(S.meta, d, name, JSON.stringify(S.P));
    melde('Gespeichert als ' + S.meta.datei);
    return null;
  }

  function liste(texte, max) {
    max = max || 12;
    return '<ul class="dlg-liste">' + texte.slice(0, max).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + (texte.length > max ? '<li>… und ' + (texte.length - max) + ' weitere</li>' : '') + '</ul>';
  }
  // Ungespeicherte Änderungen nicht stillschweigend verwerfen
  function verwerfenOk() {
    if (!S.P || !S.dirty) return Promise.resolve(true);
    return frage('Ungespeicherte Änderungen', '<p>Die offene Kalkulation hat Änderungen, die noch nicht als Datei gespeichert sind. Der Entwurf im Browser wird ersetzt.</p>',
      [{ wert: 'speichern', text: 'Erst speichern' }, { wert: false, text: 'Abbrechen' }, { wert: true, text: 'Verwerfen', prim: true }])
      .then(function (w) { return w === 'speichern' ? Promise.resolve(speichern()).then(function () { return true; }) : !!w; });
  }

  function oeffneText(text, name) {
    var r = SC.lies(text);
    if (!r.projekt) { frage('Datei lässt sich nicht öffnen', '<p>' + esc(name) + '</p>' + liste(r.fehler)); return; }
    lade(r.projekt, { titel: r.meta.titel, gespeichert: r.meta.gespeichert, datei: name, ergebnis: r.meta.ergebnis });
    geheZu(r.fehler.length ? 'pruefung' : 'start');
    if (r.fehler.length) frage('Geöffnet, mit Fehlern', '<p>Die Kalkulation ist geöffnet. Diese Angaben verletzen das Schema; Rechnen ist gesperrt, bis sie korrigiert sind:</p>' + liste(r.fehler));
    else melde('Geöffnet: ' + name + (r.migriert.length ? ' (Format aktualisiert ' + r.migriert.join(', ') + ')' : ''));
  }
  // Eine Übergabe des Prozesszeitentools oder des Lagerplaners öffnet den Dialog der Übernahme (09b-uebernahme.js) statt die Kalkulation zu ersetzen
  // Projektakten und Übergaben sind wenige hundert KB; sehr große Dateien legten den Browser beim Lesen lahm
  var MAX_DATEI_MB = 25;
  function zuGross(file) {
    if (!(file.size > MAX_DATEI_MB * 1048576)) return false;
    frage('Datei zu groß', '<p>' + esc(file.name) + ' hat ' + zahl(file.size / 1048576, 1) + ' MB. Kalkulationen und Übergaben sind deutlich kleiner; geöffnet werden Dateien bis ' + MAX_DATEI_MB + ' MB.</p>');
    return true;
  }
  function oeffneDatei(file) {
    if (zuGross(file)) return;
    ARBEIT.mit('„' + file.name + '“ wird geöffnet', function () { return file.text(); }).then(function (text) {
      var d = null;
      try { d = JSON.parse(text); } catch (e) { /* meldet SC.lies */ }
      if (d && UE.erkenne(d)) { uebergabe(d, file.name); return; }
      verwerfenOk().then(function (weiter) { if (weiter) oeffneText(text, file.name); });
    }, function () { frage('Datei lässt sich nicht lesen', '<p>' + esc(file.name) + '</p>'); });
  }

  // Leere Kalkulation: Laufzeit drei Jahre ab dem nächsten Jahr, Kalender mit üblichen Werten, Sätze noch leer
  function leereAkte() {
    var j = new Date().getFullYear() + 1;
    return {
      kopf: {},
      zeitraum: { sop: j + '-01-01', eop: (j + 2) + '-12-31' },
      kalender: { urlaub: 30, krankheit: 15, freistellung: 0, stundenTag: 8, azSchicht: 8, kundenAT: 250, inflation: 0.02 },
      saetze: { standard: {} },
      anlauf: { leistungsgrad: K.ANLAUF_VORGABE.leistungsgrad, monate: K.ANLAUF_VORGABE.monate },
      preise: [], personal: [], overhead: [], capex: [], positionen: []
    };
  }

  // ───── Schnellstart (U7, ENTSCHEIDUNGEN Nr. 36 und 40) ─────
  // Drei Wege: (a) aus Übergaben (empfohlen): Die neue Kalkulation entsteht erst mit der gelesenen Übergabe und übernimmt deren Laufzeit
  // und Projekt; (c) leer mit Projekt, Kunde, Laufzeit und Zielmarge; (b) Grobkalkulation aus Fläche, Mengen und Richtwerten (09f-grob.js)
  // mit denselben Angaben. v: Werte, mit denen der Dialog nach „Zurück“ wieder öffnet.
  function schnellstart(v) {
    var A = leereAkte(); v = v || {};
    var wert = function (x) { return x === undefined || x === null ? '' : ' value="' + esc(x) + '"'; };
    var html = '<div id="ss" class="ss"><div class="ss-weg empf"><b>Aus Übergaben <span class="chip ok">empfohlen</span></b><span>Prozesszeitentool oder Lagerplaner liefern Laufzeit, Mengen, Personal, Flächen und Investitionen. Weitere Übergaben kommen danach unter „Übernahme &amp; Abgleich“ dazu.</span></div>' +
      '<div class="ss-weg"><b>Leer beginnen</b><span>Mit diesen Angaben; alles Weitere führt die Arbeitsliste.</span><div class="felder eng">' +
      '<div class="feld breit"><label for="ss-name">Projekt</label><input type="text" id="ss-name" autocomplete="off"' + wert(v.name) + '></div>' +
      '<div class="feld"><label for="ss-kunde">Kunde</label><input type="text" id="ss-kunde" autocomplete="off"' + wert(v.kunde) + '></div>' +
      '<div class="feld"><label for="ss-ziel">Ziel-EBITA-Marge (EBITA vom Umsatz)</label><span class="einheit"><input type="text" id="ss-ziel" class="num" inputmode="decimal" autocomplete="off" placeholder="z. B. 8"' + wert(v.zielText) + '><span>%</span></span></div>' +
      '<div class="feld"><label for="ss-sop">Start (SOP)</label><input type="date" id="ss-sop" value="' + esc(v.sopText || A.zeitraum.sop) + '"></div>' +
      '<div class="feld"><label for="ss-eop">Ende</label><input type="date" id="ss-eop" value="' + esc(v.eopText || A.zeitraum.eop) + '"></div></div></div>' +
      (GR ? '<div class="ss-weg"><b>Grobkalkulation aus Fläche und Mengen</b><span>Mit den Angaben oben; dazu Fläche, Miete, Schichten und Mengen je Jahr. Leistungswerte, Tarife und indirektes Personal kommen aus Richtwerten (vorläufig).</span></div>' : '') + '</div>';
    var knoepfe = [{ wert: 'ue', text: 'Übergabe wählen …', prim: true }, { wert: 'leer', text: 'Leer anlegen' }];
    if (GR) knoepfe.push({ wert: 'grob', text: 'Grobkalkulation …' });
    var antwort = frage('Neue Kalkulation', html, knoepfe.concat([{ wert: null, text: 'Abbrechen' }]));
    // Enter in einem Feld legt leer an (sonst schickte das Formular den ersten Knopf, die Dateiauswahl)
    $('#ss').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); $('#dlg button[value="1"]').click(); } });
    antwort.then(function (w) {
      if (w === 'ue') { uebergabeWaehlen(); return; }
      if (w !== 'leer' && w !== 'grob') return;
      var t = function (id) { var el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; };
      var sop = t('ss-sop'), eop = t('ss-eop'), z = liesZahl(t('ss-ziel')), hin = [];
      var e = { name: t('ss-name') || undefined, kunde: t('ss-kunde') || undefined, zielText: t('ss-ziel'), sopText: sop, eopText: eop };
      if (/^\d{4}-\d{2}-\d{2}$/.test(sop) && /^\d{4}-\d{2}-\d{2}$/.test(eop) && sop <= eop) { e.sop = sop; e.eop = eop; } else if (sop || eop) hin.push('Laufzeit ungültig, Vorgabe gesetzt');
      if (istZahl(z) && z >= 0 && z < 100) e.zielmarge = Math.round(z * 1e8) / 1e10; else if (t('ss-ziel')) hin.push('Ziel-EBITA-Marge „' + t('ss-ziel') + '“ nicht übernommen');
      e.hinweise = hin;
      if (w === 'grob') { grobDialog(e); return; }
      var P = leereAkte();
      if (e.name) P.kopf.name = e.name;
      if (e.kunde) P.kopf.kunde = e.kunde;
      if (e.sop) P.zeitraum = { sop: e.sop, eop: e.eop };
      if (e.zielmarge !== undefined) P.zielmarge = e.zielmarge;
      mappeLoesen(); lade(P, { titel: '' }, 'neu'); geheZu('start');
      melde('Neue Kalkulation angelegt' + (hin.length ? ' – ' + hin.join(', ') : ''));
    });
  }
  // Dateiauswahl abgebrochen: Der Schnellstart legt nichts an
  $('#file-ue').addEventListener('cancel', function () { S.neuAusUebergabe = false; });

  // ───── Export als CSV (Semikolon, deutsches Dezimalkomma, mit BOM für Excel) ─────
  function csvZelle(v) {
    if (v === null || v === undefined) return '';
    if (typeof v === 'number') return isFinite(v) ? String(Math.round(v * 1e6) / 1e6).replace('.', ',') : '';
    var s = String(v);
    // Formel-Injektion: Text, den Excel als Formel läse (= + - @ Tab), bekommt ein Hochkomma davor (OWASP CSV Injection)
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function csv(zeilen) { return '﻿' + zeilen.map(function (z) { return z.map(csvZelle).join(';'); }).join('\r\n') + '\r\n'; }
  function brauchtRechnung() {
    if (ok()) return true;
    frage('Export nicht möglich', '<p>Die Kalkulation ist gesperrt. Erst die Fehler in den Prüfungen beheben.</p>', [{ wert: 'p', text: 'Zu den Prüfungen', prim: true }, { wert: null, text: 'Schließen' }])
      .then(function (w) { if (w === 'p') geheZu('pruefung'); });
    return false;
  }

  Object.assign(AKTIONEN, {
    save: speichern,
    oeffnen: function () { $('#file-open').click(); },
    neu: function () { verwerfenOk().then(function (w) { if (w) schnellstart(); }); },
    beispiel: function () {
      verwerfenOk().then(function (w) {
        if (!w) return;
        var r = SC.lies(window.KALK_BEISPIEL);
        lade(r.projekt, { titel: r.meta.titel, gespeichert: r.meta.gespeichert, datei: '' }, 'beispiel'); geheZu('start');
        melde('Beispiel geöffnet: Referenzfall A');
      });
    },
    'csv-preisblatt': function () {
      if (!brauchtRechnung()) return;
      var R = S.R, js = R.jahre;
      var z = [['Nr', 'Preisbaustein', 'Art', 'Einheit', 'Status', 'Quelle', 'Im Laufzeitumsatz', 'Preis', 'Fixpreis', 'Variabler Preis', 'Preis ohne Verhandlung', 'Selbstkosten je Einheit', 'Menge Laufzeit', 'Umsatz Laufzeit']
        .concat(js.map(function (j) { return 'Preis ' + j; }), js.map(function (j) { return 'Menge ' + j; }))];
      R.kostentraeger.forEach(function (p, i) {
        z.push([i + 1, p.name, TEXTE.art[p.art] || p.art, p.einheit, TEXTE.status[p.status] || p.status, TEXTE.quelle[p.quelle] || p.quelle, p.imLaufzeitumsatz ? 'ja' : 'nein',
          p.preis, p.preisFix, p.preisVariabel, p.preisWalkaway, p.selbstkosten.jeEinheit, p.menge, p.umsatz]
          .concat(js.map(function (j) { return p.preise[j]; }), js.map(function (j) { return p.mengen[j]; })));
      });
      z.push([], ['', 'Laufzeitumsatz', '', '', '', '', '', '', '', '', '', '', '', R.laufzeitumsatz.angebot]);
      herunterladen(dateiName('Preisblatt', '.csv'), csv(z), 'text/csv;charset=utf-8');
      melde('Preisblatt exportiert');
    },
    'csv-cbd': function () {
      if (!brauchtRechnung()) return;
      var C = S.R.cbd;
      var z = [['Kostenträger', 'Los', 'Jahr', 'Im Laufzeitumsatz', 'Kategorie', 'Kostenart', 'Kostenposition', 'Menge', 'Selbstkosten', 'davon fix', 'Gewinn', 'Risiko', 'HV', 'BU', 'NL', 'Verhandlung', 'Walkaway (Preis ohne Verhandlungsaufschlag)', 'Kalkuliert', 'Umsatz', 'Preisanteil', 'Ausgewiesene Kosten', 'Ausgewiesener Zuschlag']];
      C.zeilen.forEach(function (r) {
        z.push([r.name, r.los || '', r.jahr, r.imLaufzeitumsatz ? 'ja' : 'nein', r.kategorie, r.kostenartName, r.positionName, r.menge, r.selbstkosten, r.fix, r.gewinn, r.risiko, r.hv, r.bu, r.nl, r.verhandlung,
          r.walkaway, r.kalkuliert, r.umsatz, r.preisanteil, r.ausgewiesen.kosten, r.ausgewiesen.zuschlag]);
      });
      herunterladen(dateiName('Kostenausweis', '.csv'), csv(z), 'text/csv;charset=utf-8');
      melde('Kostenausweis exportiert (' + C.zeilen.length + ' Zeilen)');
    },
    drucken: function () { window.print(); }
  });

  // Ziehen einer Datei auf das Fenster öffnet sie
  document.addEventListener('dragover', function (e) { if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0) e.preventDefault(); });
  document.addEventListener('drop', function (e) {
    var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (!f) return;
    e.preventDefault(); oeffneDatei(f);
  });
  window.addEventListener('beforeunload', function (e) { entwurfJetzt(); if (S.P && S.dirty) { e.preventDefault(); e.returnValue = ''; } });
  // E2: ein geplanter Entwurf wird gesichert, bevor die Seite verschwindet (Neuladen, Schließen, anderer Reiter, Gerät schläft)
  window.addEventListener('pagehide', entwurfJetzt);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') entwurfJetzt(); });

  // ───── Start ─────
  SUITE.start({ ich: 'kalkulation', vor: document.querySelector('.app'), projektTipp: 'Zu den Projektdaten', beimProjekt: function () { geheZu(S.P ? 'projekt' : 'start'); } });
  (function start() {
    var leiste = null;
    try { leiste = localStorage.getItem(LEISTE_KEY); var vg = localStorage.getItem(VGL_KEY); if (VGL_ARTEN.some(function (x) { return x[0] === vg; })) S.vgl = vg; } catch (e) { /* */ }
    // U17: unter 1.500 px startet die Kennzahlenspalte eingeklappt (Streifen oben); eine gemerkte Wahl gilt vor
    if (leiste === 'zu' || (leiste === null && window.innerWidth < 1500)) $('#shell').classList.add('status-zu');
    var v = (location.hash || '').replace(/^#\/?/, '');
    S.view = REG_BY[v] ? v : 'start';
    var e = entwurfLesen(), r = e && e.datei ? SC.lies(e.datei) : null;
    if (r && r.projekt) {
      lade(r.projekt, e.meta || {});
      S.dirty = !!e.dirty; if (S.dirty) S.gespeichertP = null; entwurfSichern(); zeichne();
      melde('Entwurf aus dem Browser wiederhergestellt' + (S.dirty ? ' (nicht als Datei gespeichert)' : ''));
    } else zeichne();
    stammMenue();
    if (window.KALK_TEST) { window.KALK_TEST.mappe = function () { return MAPPE; }; window.KALK_TEST.S = S; window.KALK_TEST.aendere = aendere; window.KALK_TEST.FUNKTIONEN = FUNKTIONEN; window.KALK_TEST.stammLaden = stammLaden; window.KALK_TEST.liesZahl = liesZahl; window.KALK_TEST.entwurfJetzt = entwurfJetzt; }
  })();
})();
