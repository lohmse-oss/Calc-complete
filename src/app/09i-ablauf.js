  // ───── Geführter Ablauf mit der Projektmappe (Nr. 65) ─────
  // Neue Stände beim Zurückkehren in das Fenster erkennen; alles Neue nacheinander übernehmen. Jeder Dialog zeigt seine Änderungen:
  // „Übernehmen“ führt zum nächsten Stand, „Abbrechen“ beendet die Folge.
  function mappeNeues() { return mappeStaende().filter(function (x) { return x.stand === 'neu'; }); }
  function mappeNeuesText() { return mappeNeues().map(function (x) { return x.titel; }).join(', '); }
  function mappeAllesNeue(nr, von) {
    var L = mappeNeues(), d = $('#dlg'); if (!L.length) return;
    nr = nr || 1; von = von || L.length;
    uebergabe(L[0].e.daten, L[0].e.name);
    if (!d.open) return;
    if (von > 1) d.setAttribute('data-folge', nr + ' von ' + von);
    d.addEventListener('close', function () {
      d.removeAttribute('data-folge');
      setTimeout(function () { var n = mappeNeues().length; if (n && n < L.length && !d.open) mappeAllesNeue(nr + 1, von); }, 0);
    }, { once: true });
  }
  AKTIONEN['mappe-alles'] = function () { $('#toast').classList.remove('an'); mappeAllesNeue(); };

  var MAPPE_LIEST = false;
  function mappeKennung(l) { return (l || []).map(function (e) { return e.pfad + '|' + e.zeit; }).join('\n'); }
  // Still nachlesen: gezeichnet und gemeldet wird nur, wenn sich in der Mappe etwas geändert hat; ein offener Dialog bleibt ungestört
  function mappeStillLesen() {
    var m = MAPPE; if (!m || !m.handle || MAPPE_LIEST || $('#dlg').open) return;
    var vorher = mappeNeuesText(); MAPPE_LIEST = true;
    MP.lies(m).then(function (r) {
      if (MAPPE !== m || mappeKennung(r.eintraege) === mappeKennung(m.eintraege)) return;
      m.eintraege = r.eintraege; m.fehler = r.fehler; mappeGeaendert();
      var neu = mappeNeuesText();
      if (neu && neu !== vorher) melde('Neu in der Projektmappe: ' + neu, S.P ? { text: 'Übernehmen …', act: 'mappe-alles' } : null);
    }, function () { /* Ordner gerade nicht erreichbar: „Neu einlesen“ nennt den Grund */ }).then(function () { MAPPE_LIEST = false; });
  }
  window.addEventListener('focus', mappeStillLesen);

  // Hinweis der Startseite: neue Stände zuerst, sonst der erste offene Meilenstein
  function naechsterHinweis(naechst) {
    var n = S.P ? mappeNeues().length : 0;
    if (n) return { text: 'Neu in der Projektmappe: ' + mappeNeuesText(), knopf: '<button type="button" class="btn klein prim" data-act="mappe-alles">' + (n > 1 ? 'Alles Neue übernehmen …' : 'Übernehmen …') + '</button>' };
    return naechst ? { text: naechst.offen, knopf: '<button type="button" class="btn klein prim" data-go="' + naechst.go + '">' + esc(REG_BY[naechst.go] ? 'Zu ' + REG_BY[naechst.go].titel : 'Weiter') + '</button>' } : null;
  }
  // Meilenstein nur mit offener Mappe: das Ergebnis liegt freigegeben für den Leitstand bereit
  function meilensteinLeitstand() {
    return MAPPE ? [{ t: 'Ergebnis im Leitstand', ok: ergebnisStand().gleich, go: 'uebernahme', offen: 'Ergebnis in die Projektmappe freigeben; der Leitstand zeigt es an' }] : [];
  }
