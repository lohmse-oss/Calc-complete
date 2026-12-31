  // ───── Kalkulation in der Projektmappe (Nr. 112) ─────
  // Bei offener Mappe geht „Speichern“ nach <Mappe>/kalkulation/, und jede Freigabe legt den Arbeitsstand dort mit ab. So finden ihn die
  // zweite Person der Freigabe und eine Vertretung an einem anderen Rechner. Überschrieben wird nie. Ohne Mappe, mit einer nur gelesenen
  // Mappe oder der eines anderen Projekts bleibt es beim Download.
  var ARBEIT_ORDNER = 'kalkulation', ARBEIT_ENDUNG = '.calc.json', ARBEIT_ANZEIGE = 10;
  function mappeFremd() {
    var k = S.P && S.P.kopf && S.P.kopf.kennung, e = MAPPE && MP.neueste(MAPPE.eintraege, 'ls-vorgaben'), p = (e && e.daten.projekt) || {};
    return !!(k && p.kennung && p.kennung !== k);
  }
  function arbeitInMappe() { return !!(S.P && MAPPE && MAPPE.handle && !mappeFremd()); }
  // Liegt schon eine Datei in der Mappe, auf der dieser Stand nicht beruht, hat jemand anders weitergearbeitet
  function arbeitAndere(L) { return L[0] && L[0].name !== S.meta.datei ? ' Achtung: In der Mappe lag schon ein anderer Arbeitsstand vom ' + MP.wann(L[0].zeit) + '. Beide sind erhalten.' : ''; }
  // Nach dem Schreiben: Gesichert ist der geschriebene Stand; was inzwischen geändert oder geöffnet wurde, bleibt ungespeichert
  function gespeichertVermerken(meta, d, name, p) {
    if (S.meta !== meta) return;
    meta.gespeichert = d.gespeichert; meta.datei = name;
    S.gespeichertP = p; S.dirty = JSON.stringify(S.P) !== p; S.gespeichertUm = uhrzeit();
    entwurfSichern(); zeichneKopf();
  }
  function dateiMeta() { return { titel: titel(), ergebnis: S.meta.ergebnis }; }
  // Ergebnis: Text für die Meldung; misslingt das Schreiben, lädt der Browser die Datei herunter
  function arbeitAblegen() {
    var m = MAPPE, meta = S.meta, p = JSON.stringify(S.P), d = SC.datei(S.P, dateiMeta()), name = dateiName('Projekt', ARBEIT_ENDUNG), text = JSON.stringify(d, null, 2), andere = '';
    return MP.arbeitsdateien(m, ARBEIT_ORDNER, ARBEIT_ENDUNG).then(function (L) {
      andere = arbeitAndere(L);
      return ARBEIT.mit('Kalkulation wird gespeichert', function () { return MP.legeAb(m, ARBEIT_ORDNER, name, text); });
    }).then(function (r) {
      if (!r.ok) herunterladen(name, text, 'application/json');
      gespeichertVermerken(meta, d, r.ok ? r.pfad.split('/').pop() : name, p); arbeitLesen(m);
      return (r.ok ? 'Gespeichert in der Projektmappe: ' + r.pfad + '.' : 'Schreiben in die Projektmappe nicht möglich (' + r.meldung + '). Kalkulation heruntergeladen: ' + name + '.') + andere;
    });
  }
  // Nach einer Freigabe: Arbeitsstand mit ablegen, wenn er noch nicht in der Mappe liegt. Ergebnis: Zusatz zur Meldung
  function arbeitMitFreigabe() {
    if (!S.P || !MAPPE || !MAPPE.handle) return Promise.resolve('');
    return MP.arbeitsdateien(MAPPE, ARBEIT_ORDNER, ARBEIT_ENDUNG).then(function (L) {
      if (!S.dirty && L.some(function (e) { return e.name === S.meta.datei; })) return '';
      return arbeitAblegen().then(function (t) { return ' ' + t.replace(/^Gespeichert in der Projektmappe: [^ ]+/, 'Kalkulation mit abgelegt.'); });
    });
  }

  // ───── Öffnen aus der Mappe ─────
  function arbeitLesen(m) {
    if (!m) return Promise.resolve();
    return MP.arbeitsdateien(m, ARBEIT_ORDNER, ARBEIT_ENDUNG).then(function (L) { m.arbeit = L; if (MAPPE === m) zeichne(); });
  }
  function arbeitListe() { return ((MAPPE && MAPPE.arbeit) || []).slice(0, ARBEIT_ANZEIGE); }
  function arbeitName(e) { return MP.wann(e.zeit) + (e.nr > 1 ? ' (' + e.nr + ')' : '') + (S.P && e.name === S.meta.datei ? ' · geöffnet' : ''); }
  function arbeitOeffnen(e) {
    return e.lies().then(function (t) { oeffneDatei(new File([t], e.name, { type: 'application/json' })); }, function () { melde('„' + e.name + '“ ist nicht lesbar.'); });
  }
  AKTIONEN['mappe-arbeit'] = function () { var e = arbeitListe()[+$('#mappe-arbeit').value]; if (e) arbeitOeffnen(e); };
  // Mappe ohne offene Kalkulation: Liegt schon eine darin, wird sie zuerst angeboten; sonst gleich weiter
  function arbeitAnbieten(weiter) {
    MP.arbeitsdateien(MAPPE, ARBEIT_ORDNER, ARBEIT_ENDUNG).then(function (L) {
      if (!L.length) { weiter(); return; }
      frage('Projektmappe „' + MAPPE.name + '“', '<p>In der Mappe liegt eine Kalkulation vom ' + esc(MP.wann(L[0].zeit)) + '.</p>',
        [{ wert: 'auf', text: 'Kalkulation öffnen', prim: true }, { wert: 'neu', text: 'Neue beginnen …' }, { wert: null, text: 'Abbrechen' }])
        .then(function (w) { if (w === 'auf') arbeitOeffnen(L[0]); else if (w === 'neu') weiter(); });
    });
  }
  // Zeile der Karte Projektmappe: jüngste Kalkulationen zur Wahl
  function arbeitZeile() {
    var L = arbeitListe(); if (!L.length) return '';
    return '<div class="aktionen" style="margin-top:10px"><label class="mappe-kuerzel" title="Vollständige Kalkulationen im Unterordner ' + ARBEIT_ORDNER + ' der Mappe">Kalkulation <select id="mappe-arbeit">' +
      L.map(function (e, i) { return '<option value="' + i + '" title="' + esc(e.name) + '">' + esc(arbeitName(e)) + '</option>'; }).join('') + '</select></label><button type="button" class="btn klein" data-act="mappe-arbeit">Öffnen</button></div>';
  }

  // ───── Stände der Mappe nach ihrem Inhalt (Nr. 113) ─────
  // Eine jüngere Fassung, die für die Kalkulation nichts ändert, gilt als übernommen
  function mappeStandZu(e) {
    if (!S.P || S.neuAusUebergabe) return 'neu';
    var s = UE.standZu(S.P, e.daten);
    return s === 'neu' && MP.ohneAenderung(MAPPE.eintraege, e, UE.zeitZu(S.P, e.daten), 'kalk') ? 'uebernommen' : s;
  }
  // Beruht eine Übergabe auf älteren Vorgaben als denen der Mappe? Dann passen Personal oder Lager nicht zu den Mengen
  function vorgabenVeraltet(e) {
    var ls = MP.neueste(MAPPE.eintraege, 'ls-vorgaben'), q = (e.daten.quellen || {}).leitstand; if (!ls || !q || typeof q !== 'object') return false;
    var zeit = Date.parse((q.freigabe && q.freigabe.zeit) || q.erstellt);
    return isFinite(zeit) && ls.zeit > zeit + 999 && !MP.ohneAenderung(MAPPE.eintraege, ls, zeit, UE.erkenne(e.daten) === 'lagerplaner' ? 'lp' : 'pzt');
  }
  function vorgabenPruefungen(add) {
    mappeStaende().filter(function (x) { return x.e.format !== 'ls-vorgaben' && vorgabenVeraltet(x.e); }).forEach(function (x) {
      add('gelb', x.titel + ' beruht auf älteren Vorgaben des Leitstands: ' + (x.quelle === 'lagerplaner' ? 'Fläche und Geräte' : 'Personal') + ' passen möglicherweise nicht zu den Mengen. Dort neu freigeben lassen', 'uebernahme', 'Abgleich', { freigabe: true });
    });
  }
