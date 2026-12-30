  // ───── Auswahl je Position und Verzicht auf einen Stand (ENTSCHEIDUNGEN Nr. 107; src/lager-auswahl.js) ─────
  var AUS_GRUND = ['vom Kunden gestellt', 'schon vorhanden', 'Dienstleister stellt'], AUS_ANDERER = 'anderer Grund';
  var UE_FOLGE = null;   // laufende Folge „Alles Neue übernehmen“: { nr, von, weiter }

  // Kennungen mit Grund aus der letzten Übernahme; ab hier führt der Dialog die Auswahl
  function ausVorgabe() { UD.o.auslassen = {}; (UD.r.posten || []).forEach(function (p) { if (p.grund) UD.o.auslassen[p.lp] = p.grund; }); }
  function ausUmfang(p) { return p.art === 'flaeche' ? zahl(p.m2, 0) + ' m²' : p.art === 'fahrzeug' ? anz(p.anzahl, 'Fahrzeug', 'Fahrzeuge') : euro(p.wert); }
  function ausZeile(p) {
    var g = UD.o.auslassen[p.lp], frei = g !== undefined && AUS_GRUND.indexOf(g) < 0;
    var opt = function (v, t, an) { return '<option value="' + esc(v) + '"' + (an ? ' selected' : '') + '>' + esc(t) + '</option>'; };
    return '<tr' + (g === undefined ? '' : ' class="aus"') + '><td class="name">' + esc(p.name) + '</td><td class="z">' + ausUmfang(p) + '</td><td><select data-ue-aus="' + esc(p.lp) + '" aria-label="' + esc('Übernahme ' + p.name) + '">' + opt('', 'übernehmen', g === undefined) +
      AUS_GRUND.map(function (t) { return opt(t, 'nicht: ' + t, g === t); }).join('') + opt(AUS_ANDERER, 'nicht: ' + AUS_ANDERER, frei) + '</select>' +
      (frei ? ' <input type="text" data-ue-ausgrund="' + esc(p.lp) + '" value="' + esc(g === AUS_ANDERER ? '' : g) + '" placeholder="Grund" maxlength="120" aria-label="' + esc('Grund ' + p.name) + '">' : '') + '</td></tr>';
  }
  function ausTabelle(r) {
    var L = r.posten || [], n = L.filter(function (p) { return UD.o.auslassen[p.lp] !== undefined; }).length; if (!L.length) return '';
    return '<details class="ue-aus"' + (n || UD.ausOffen ? ' open' : '') + '><summary>Positionen auswählen <span class="chip' + (n ? ' gelb' : '') + '">' + (n ? n + ' von ' + L.length + ' nicht übernommen' : L.length + ' werden übernommen') + '</span></summary>' +
      '<p class="hinweis tt">Was der Kunde stellt oder schon da ist, gehört nicht in den Preis. Der Grund bleibt für die nächste Übernahme gemerkt und steht im Leitstand.</p>' +
      '<div class="tw"><table class="tb" id="ue-auswahl"><thead><tr><th>Position</th><th class="z">Umfang</th><th>Übernahme</th></tr></thead><tbody>' + L.map(ausZeile).join('') + '</tbody></table></div></details>';
  }
  // Änderung im Dialog; true, wenn das Feld hierher gehört
  function ausAenderung(el) {
    var k = el.getAttribute('data-ue-aus'), g = el.getAttribute('data-ue-ausgrund');
    if (k === null && g === null) return false;
    UD.ausOffen = true;
    if (g !== null) UD.o.auslassen[g] = el.value.trim() || AUS_ANDERER;
    else if (el.value) UD.o.auslassen[k] = el.value; else delete UD.o.auslassen[k];
    return true;
  }

  // Knöpfe des Dialogs: in einer Folge geht „Überspringen“ zum nächsten Stand, der Stand bleibt „neu“
  function ueKnoepfe(n) {
    return '<button class="btn" value="abbrechen">' + (UE_FOLGE ? 'Folge abbrechen' : 'Abbrechen') + '</button><button class="btn" value="verzicht" title="Diesen Stand mit Grund als bewusst nicht übernommen vermerken">Nicht übernehmen …</button>' +
      (UE_FOLGE ? '<button class="btn" value="skip" title="Zum nächsten Stand; dieser bleibt offen">Überspringen</button>' : '') + '<button class="btn prim" value="ok">' + (n ? 'Übernehmen' : 'Stand vermerken') + '</button>';
  }
  function ueVerzicht(D) {
    var html = '<p>' + esc(D.name) + '</p><p class="hinweis tt">Der Stand gilt dann nicht mehr als neu, und der Leitstand zeigt den Grund. Eine spätere Freigabe meldet sich wieder.</p><div class="felder eng"><div class="feld breit"><label for="vz-grund">Grund</label><input type="text" id="vz-grund" maxlength="200" list="vz-liste" autocomplete="off"><datalist id="vz-liste">' +
      ['Kunde stellt Lager und Ausstattung', 'Angebot rechnet bewusst mit der bisherigen Fassung'].map(function (t) { return '<option value="' + esc(t) + '">'; }).join('') + '</datalist></div></div>';
    return frage('Stand nicht übernehmen', html, [{ wert: true, text: 'Vermerken', prim: true }, { wert: null, text: 'Abbrechen' }]).then(function (w) {
      var t = String(($('#vz-grund') || {}).value || '').trim();
      if (!w || !t) { if (w) melde('Ohne Grund nichts vermerkt'); return false; }
      aendere(function (P) { UE.setzeVerzicht(P, D.U, D.art, t); }, 'Stand bewusst nicht übernommen');
      melde('Vermerkt: ' + D.name + ' bewusst nicht übernommen');
      return true;
    });
  }
  // Nach dem Dialog: übernehmen, verzichten oder nichts; eine Folge geht danach weiter
  function ueFertig(D, wahl) {
    var F = UE_FOLGE; UE_FOLGE = null;
    if (wahl === 'ok') wendeUebernahmeAn(D);
    var p = wahl === 'verzicht' ? new Promise(function (res) { setTimeout(function () { ueVerzicht(D).then(res); }, 0); }) : Promise.resolve(true);
    p.then(function (getan) { if (F) setTimeout(function () { F.weiter(getan ? wahl : 'skip'); }, 0); });
  }

  // ───── Alles Neue nacheinander ─────
  // F = { L: Stände, i, offen: [Titel], getan }
  function mappeSchritt(F) {
    var x = F.L[F.i], d = $('#dlg');
    function weiter(wahl) {
      if (wahl !== 'ok' && wahl !== 'verzicht') F.offen.push(x.titel); else F.getan++;
      F.i++;
      if (wahl === 'abbrechen') { F.offen = F.offen.concat(F.L.slice(F.i).map(function (y) { return y.titel; })); F.i = F.L.length; }
      if (F.i < F.L.length) mappeSchritt(F); else mappeFolgeEnde(F);
    }
    UE_FOLGE = F.L.length > 1 ? { nr: F.i + 1, von: F.L.length, weiter: weiter } : null;
    if (UE_FOLGE) d.setAttribute('data-folge', UE_FOLGE.nr + ' von ' + UE_FOLGE.von);
    uebergabe(x.e.daten, x.e.name);
    if (UD || !UE_FOLGE) return;
    UE_FOLGE = null;   // Meldung statt Abgleich, z. B. leere Übergabe
    if (d.open) d.addEventListener('close', function () { setTimeout(function () { weiter('skip'); }, 0); }, { once: true }); else weiter('skip');
  }
  function mappeFolgeEnde(F) {
    $('#dlg').removeAttribute('data-folge');
    if (F.offen.length) melde(F.getan + ' von ' + F.L.length + ' Ständen erledigt. Noch offen: ' + F.offen.join(', '));
  }
  function mappeAllesNeue() { var L = mappeNeues(); if (L.length) mappeSchritt({ L: L, i: 0, offen: [], getan: 0 }); }

  // ───── Anzeige und Prüfungen ─────
  function ausListe() { return lagerStaende().reduce(function (l, o) { return l.concat((o.st.ausgelassen || []).map(function (p) { return p.name + ' (' + p.grund + ')'; })); }, []); }
  function ausAnzeige() { var L = ausListe(); return L.length ? anzeige('Nicht übernommen', '<span class="chip" id="ue-aus-chip" title="' + esc(L.join('; ')) + '">' + anz(L.length, 'Position', 'Positionen') + '</span>') : ''; }
  function ausPruefungen(add) {
    var L = ausListe(); if (L.length) add('info', 'Aus dem Lagerplaner bewusst nicht übernommen: ' + L.join('; '), 'uebernahme', 'Abgleich');
    ((S.P.quellen || {}).verzicht || []).forEach(function (v) { add('info', 'Stand aus ' + QUELLEN[v.quelle].dem + ' vom ' + datumZeit(v.zeit) + ' bewusst nicht übernommen: ' + v.grund, 'uebernahme', 'Abgleich'); });
  }
  function verzichtChip(x) { var v = UE.verzicht(S.P, x.e.daten, x.quelle) || {}; return '<span class="chip" title="' + esc(v.grund || '') + '">bewusst nicht übernommen</span>'; }
  // Teile der Regalanlage (Nr. 108) im Detail der Investition
  function cxTeile(c) { return (c.teile || []).length ? '<p class="hinweis tt" id="cx-teile">Ein Anlagegut aus: ' + esc(c.teile.join('; ')) + '. Der Lagerplaner liefert die Summe; die GWG-Grenze gilt für die ganze Anlage.</p>' : ''; }
