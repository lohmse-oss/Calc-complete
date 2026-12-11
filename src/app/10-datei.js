  /* Datei: Speichern (.calc.json), Öffnen, Neu, Beispiel, Export als CSV, Drucken und der Start der Oberfläche.
   * Diese Teildatei schließt den gemeinsamen Gültigkeitsbereich und muss die letzte bleiben. */
  function herunterladen(name, text, typ) {
    var b = new Blob([text], { type: typ }), a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  function dateiName(endung) { return slug(titel() || 'kalkulation') + endung; }
  function uhrzeit() { return new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); }

  function speichern() {
    if (!S.P) { melde('Keine Kalkulation offen'); return; }
    var d = SC.datei(S.P, { titel: titel() });
    herunterladen(dateiName('.calc.json'), JSON.stringify(d, null, 2), 'application/json');
    S.meta.gespeichert = d.gespeichert; S.meta.datei = dateiName('.calc.json');
    S.dirty = false; S.gespeichertUm = uhrzeit(); S.gespeichertP = JSON.stringify(S.P);
    entwurfSichern(); zeichneKopf();
    melde('Gespeichert als ' + S.meta.datei);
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
      .then(function (w) { if (w === 'speichern') { speichern(); return true; } return !!w; });
  }

  function oeffneText(text, name) {
    var r = SC.lies(text);
    if (!r.projekt) { frage('Datei lässt sich nicht öffnen', '<p>' + esc(name) + '</p>' + liste(r.fehler)); return; }
    lade(r.projekt, { titel: r.meta.titel, gespeichert: r.meta.gespeichert, datei: name });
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
    var fr = new FileReader();
    fr.onload = function () {
      var text = String(fr.result), d = null;
      try { d = JSON.parse(text); } catch (e) { /* meldet SC.lies */ }
      if (d && UE.erkenne(d)) { uebergabe(d, file.name); return; }
      verwerfenOk().then(function (weiter) { if (weiter) oeffneText(text, file.name); });
    };
    fr.onerror = function () { frage('Datei lässt sich nicht lesen', '<p>' + esc(file.name) + '</p>'); };
    fr.readAsText(file);
  }

  // Leere Kalkulation: Laufzeit drei Jahre ab dem nächsten Jahr, Kalender mit üblichen Werten, Sätze noch leer
  function leereAkte() {
    var j = new Date().getFullYear() + 1;
    return {
      kopf: {},
      zeitraum: { sop: j + '-01-01', eop: (j + 2) + '-12-31' },
      kalender: { urlaub: 30, krankheit: 10, freistellung: 0, stundenTag: 8, azSchicht: 8, kundenAT: 250, inflation: 0.02 },
      saetze: { standard: {} },
      anlauf: { leistungsgrad: K.ANLAUF_VORGABE.leistungsgrad, monate: K.ANLAUF_VORGABE.monate },
      preise: [], personal: [], overhead: [], capex: [], positionen: []
    };
  }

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
    frage('Export nicht möglich', '<p>Die Kalkulation ist gesperrt. Erst die roten Prüfungen beheben.</p>', [{ wert: 'p', text: 'Zu den Prüfungen', prim: true }, { wert: null, text: 'Schließen' }])
      .then(function (w) { if (w === 'p') geheZu('pruefung'); });
    return false;
  }

  Object.assign(AKTIONEN, {
    save: speichern,
    oeffnen: function () { $('#file-open').click(); },
    neu: function () {
      verwerfenOk().then(function (w) {
        if (!w) return;
        lade(leereAkte(), { titel: '' }, 'neu'); geheZu('projekt');
        melde('Neue Kalkulation angelegt');
      });
    },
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
      herunterladen(dateiName('-preisblatt.csv'), csv(z), 'text/csv;charset=utf-8');
      melde('Preisblatt exportiert');
    },
    'csv-cbd': function () {
      if (!brauchtRechnung()) return;
      var C = S.R.cbd;
      var z = [['Kostenträger', 'Los', 'Jahr', 'Im Laufzeitumsatz', 'Kategorie', 'Kostenart', 'Kostenposition', 'Menge', 'Selbstkosten', 'davon fix', 'Gewinn', 'Risiko', 'HV', 'BU', 'NL', 'Verhandlung', 'Walkaway', 'Kalkuliert', 'Umsatz', 'Preisanteil', 'Ausgewiesene Kosten', 'Ausgewiesener Zuschlag']];
      C.zeilen.forEach(function (r) {
        z.push([r.name, r.los || '', r.jahr, r.imLaufzeitumsatz ? 'ja' : 'nein', r.kategorie, r.kostenartName, r.positionName, r.menge, r.selbstkosten, r.fix, r.gewinn, r.risiko, r.hv, r.bu, r.nl, r.verhandlung,
          r.walkaway, r.kalkuliert, r.umsatz, r.preisanteil, r.ausgewiesen.kosten, r.ausgewiesen.zuschlag]);
      });
      herunterladen(dateiName('-kostenausweis.csv'), csv(z), 'text/csv;charset=utf-8');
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
  window.addEventListener('beforeunload', function (e) { if (S.P && S.dirty) { e.preventDefault(); e.returnValue = ''; } });

  // ───── Start ─────
  (function start() {
    var leiste = null;
    try { leiste = localStorage.getItem(LEISTE_KEY); var vg = localStorage.getItem(VGL_KEY); if (VGL_ARTEN.some(function (x) { return x[0] === vg; })) S.vgl = vg; } catch (e) { /* */ }
    if (leiste === 'zu' || (leiste === null && window.innerWidth < 1280)) $('#shell').classList.add('status-zu');
    var v = (location.hash || '').replace(/^#\/?/, '');
    S.view = REG_BY[v] ? v : 'start';
    var e = entwurfLesen(), r = e && e.datei ? SC.lies(e.datei) : null;
    if (r && r.projekt) {
      lade(r.projekt, e.meta || {});
      S.dirty = !!e.dirty; if (S.dirty) S.gespeichertP = null; entwurfSichern(); zeichne();
      melde('Entwurf aus dem Browser wiederhergestellt' + (S.dirty ? ' (nicht als Datei gespeichert)' : ''));
    } else zeichne();
    stammMenue();
    if (window.KALK_TEST) { window.KALK_TEST.S = S; window.KALK_TEST.aendere = aendere; window.KALK_TEST.FUNKTIONEN = FUNKTIONEN; window.KALK_TEST.stammLaden = stammLaden; }
  })();
})();
