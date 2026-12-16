  // ───── Preisbausteine & Mengen aus Excel oder CSV (Gestaltungsrichtlinie Massenimport, ENTSCHEIDUNGEN Nr. 44) ─────
  // Einfügen oder CSV-Datei; jede Spalte bekommt ein Ziel (erkannt an der Überschrift, im Dialog änderbar); Vorschau mit benannten
  // Fehlerzeilen; Ergänzen oder Ersetzen; ein Schritt im Verlauf, Rückgängig mit Strg+Z. Der Kern liegt in src/tabellen-import.js.
  var TI = window.PZKALKTI, IMP = null, impT = null;
  AKTIONEN['pb-import'] = function () { oeffneImport(); };
  function oeffneImport() {
    IMP = { text: '', T: null, ziel: [], modus: 'ergaenzen', datei: '' };
    var d = $('#dlg');
    d.classList.add('breit');
    d.innerHTML = '<form method="dialog" class="ue-dlg imp-dlg"><div class="dlg-k"><h3>Preisbausteine &amp; Mengen importieren</h3>' +
      '<p class="dim">Bereich aus Excel einfügen (mit Überschriftenzeile) oder eine CSV-Datei wählen. Erkannt werden Bezeichnung, Kennung, PCF-Kennung, Abrechnungsart, Einheit, Status und Mengenspalten mit Jahreszahl („2028“, „Menge 2028“) oder „Jahr 1“ … „Jahr n“.</p>' +
      '<div class="imp-quelle"><textarea id="imp-text" rows="4" aria-label="Tabelle aus Excel einfügen" placeholder="Bezeichnung&#9;Abrechnungsart&#9;2028&#9;2029&#10;Wareneingang Palette&#9;je Palette&#9;40000&#9;42000"></textarea>' +
      '<div class="imp-knoepfe"><button type="button" class="btn klein" id="imp-datei-knopf">CSV-Datei wählen …</button><input type="file" id="imp-datei" accept=".csv,.txt,.tsv,text/csv,text/plain" hidden aria-label="CSV-Datei mit Preisbausteinen wählen"><span class="dim" id="imp-datei-name"></span></div></div>' +
      '<div id="imp-inhalt"></div></div>' +
      '<div class="dlg-f"><button class="btn" value="">Abbrechen</button><button class="btn prim" value="ok" id="imp-ok" disabled>Übernehmen</button></div></form>';
    var ta = $('#imp-text'), fi = $('#imp-datei');
    ta.addEventListener('input', function () { clearTimeout(impT); impT = setTimeout(function () { impText(ta.value, ''); }, 200); });
    $('#imp-datei-knopf').addEventListener('click', function () { fi.click(); });
    fi.addEventListener('change', function () {
      var f = fi.files && fi.files[0]; if (!f || zuGross(f)) return;
      // Excel speichert CSV oft in Windows-1252: Ersatzzeichen beim UTF-8-Lesen → neu lesen
      var r = new FileReader();
      r.onload = function () {
        var t = String(r.result);
        if (t.indexOf('�') >= 0) { var r2 = new FileReader(); r2.onload = function () { impText(String(r2.result), f.name); }; r2.readAsText(f, 'windows-1252'); }
        else impText(t, f.name);
      };
      r.readAsText(f);
    });
    d.onchange = impAenderung;
    d.onclose = function () {
      clearTimeout(impT); d.classList.remove('breit'); d.onchange = null;
      var D = IMP; IMP = null;
      if (d.returnValue === 'ok' && D && D.A && D.A.bausteine.length) wendeImportAn(D);
    };
    d.returnValue = ''; d.showModal(); ta.focus();
  }
  function impText(text, datei) {
    IMP.text = text; IMP.datei = datei || '';
    IMP.T = TI.leseTabelle(text);
    var kopf = IMP.T.zeilen[0] || [], z = TI.erkenneSpalten(kopf, jahre());
    IMP.ziel = kopf.map(function (t, i) {
      var f = Object.keys(z.felder).filter(function (k) { return z.felder[k] === i; })[0];
      return f ? f : z.jahre[i] !== undefined ? 'j' + z.jahre[i] : '';
    });
    if (datei) { $('#imp-datei-name').textContent = datei; $('#imp-text').value = text; }
    impZeichne();
  }
  function impZuordnung() {
    var z = { felder: {}, jahre: {} };
    IMP.ziel.forEach(function (w, i) { if (!w) return; if (w[0] === 'j') z.jahre[i] = +w.slice(1); else if (z.felder[w] === undefined) z.felder[w] = i; });
    return z;
  }
  function impAenderung(e) {
    var el = e.target, k = el.getAttribute('data-imp-sp');
    if (k !== null) {
      var w = el.value;
      // ein Feld (außer Mengen) nur einer Spalte: die bisherige verliert es
      if (w && w[0] !== 'j') IMP.ziel = IMP.ziel.map(function (x, i) { return x === w && i !== +k ? '' : x; });
      IMP.ziel[+k] = w;
    } else if (el.name === 'imp-modus') IMP.modus = el.value;
    else return;
    impZeichne();
    var f = $('#dlg').querySelector(k !== null ? '[data-imp-sp="' + k + '"]' : 'input[name="imp-modus"]:checked'); if (f) f.focus();
  }
  function impZeichne() {
    var T = IMP.T, el = $('#imp-inhalt'), okB = $('#imp-ok');
    if (!T || T.zeilen.length < 2) { el.innerHTML = T && T.zeilen.length ? '<p class="hinweis">Nur eine Zeile: Die erste Zeile ist die Überschrift, darunter folgen die Bausteine.</p>' : ''; okB.disabled = true; IMP.A = null; return; }
    var js = jahre(), kopf = T.zeilen[0];
    var opt = [['', 'nicht übernehmen']].concat(TI.FELDER.map(function (f) { return [f.id, f.text]; })).concat(js.map(function (j) { return ['j' + j, 'Menge ' + j]; }));
    var h = '<h4>Spalten zuordnen</h4><div class="imp-sp">' +
      kopf.map(function (t, i) {
        var bsp = T.zeilen.slice(1, 4).map(function (r) { return r[i] || ''; }).filter(Boolean).join(' · ');
        var w = IMP.ziel[i] || '', fremd = w && !opt.some(function (o) { return o[0] === w; });
        return '<label class="imp-zelle' + (w ? ' an' : '') + '"><span class="imp-k">' + esc(t || 'Spalte ' + (i + 1)) + '</span><span class="imp-b" title="' + esc(bsp) + '">' + esc(bsp || '–') + '</span>' +
          '<select data-imp-sp="' + i + '" aria-label="Ziel der Spalte ' + esc(t || i + 1) + '">' +
          (fremd ? '<option value="' + esc(w) + '" selected>Menge ' + esc(w.slice(1)) + ' (außerhalb der Laufzeit)</option>' : '') +
          opt.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === w ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label>';
      }).join('') + '</div>';
    var A = IMP.A = TI.auswerten(T, impZuordnung(), S.P), alt = S.P.preise || [];
    // Wirkung je Modus vorab zählen (an einer Kopie)
    var probe = JSON.parse(JSON.stringify({ preise: alt })), w = TI.anwenden(probe, A, IMP.modus);
    h += '<h4>Übernahme</h4><div class="imp-modus" role="radiogroup" aria-label="Art der Übernahme">' +
      '<label><input type="radio" name="imp-modus" value="ergaenzen"' + (IMP.modus === 'ergaenzen' ? ' checked' : '') + '> Ergänzen: gleiche Kennung oder Bezeichnung wird aktualisiert, neue werden angehängt</label>' +
      '<label><input type="radio" name="imp-modus" value="ersetzen"' + (IMP.modus === 'ersetzen' ? ' checked' : '') + '> Ersetzen: die Liste ersetzt alle Preisbausteine</label></div>' +
      '<div class="ue-sum"><span class="chip ok">' + w.neu + ' neu</span><span class="chip">' + w.aktualisiert + ' aktualisiert</span>' +
      (w.entfernt.length ? '<span class="chip gelb">' + w.entfernt.length + ' entfernt</span>' : '') +
      '<span class="chip ' + (A.fehler.length ? 'gelb' : 'ok') + '">' + anz(A.fehler.length, 'Fehlerzeile', 'Fehlerzeilen') + '</span></div>';
    if (w.entfernt.length) h += '<p class="hinweis amber">Entfernt werden ' + w.entfernt.map(function (id) { var p = alt.filter(function (x) { return x.id === id; })[0]; return esc(p ? p.name || p.id : id); }).join(', ') + ', mit ihren Anteilen in der Verteilung.</p>';
    if (A.fehler.length) h += '<h4>Nicht übernommen</h4><ul class="dlg-liste imp-fehler">' + A.fehler.map(function (f) { return '<li>Zeile ' + f.zeile + ': ' + esc(f.text) + '</li>'; }).join('') + '</ul>';
    A.hinweise.forEach(function (t) { h += '<p class="hinweis">' + esc(t) + '</p>'; });
    if (A.bausteine.length) {
      var zj = js.filter(function (j) { return A.jahre.indexOf(j) >= 0; }), max = 8;
      h += '<h4>Vorschau</h4><div class="tw"><table class="tb imp-vorschau"><thead><tr><th>Preisbaustein</th><th>Abrechnung</th>' + zj.map(function (j) { return '<th class="z">' + j + '</th>'; }).join('') + '</tr></thead><tbody>' +
        A.bausteine.slice(0, max).map(function (b) {
          var vorh = alt.some(function (p) { return (b.id && p.id === b.id) || String(p.name || '').trim().toLowerCase() === b.name.toLowerCase(); });
          return '<tr><td class="name">' + esc(b.name) + (b.id ? '<span class="sub">' + esc(b.id) + '</span>' : '') + (vorh ? ' <span class="chip">vorhanden</span>' : '') + '</td><td>' + esc(TEXTE.art[b.art || 'stueck']) + (b.einheit ? ' · ' + esc(b.einheit) : '') + '</td>' +
            zj.map(function (j) { return '<td class="z">' + (b.mengen[j] !== undefined ? zahl(b.mengen[j]) : '') + '</td>'; }).join('') + '</tr>';
        }).join('') + (A.bausteine.length > max ? '<tr><td colspan="' + (2 + zj.length) + '" class="dim">… und ' + (A.bausteine.length - max) + ' weitere</td></tr>' : '') + '</tbody></table></div>';
    }
    el.innerHTML = h;
    okB.disabled = !A.bausteine.length;
    okB.textContent = A.bausteine.length ? anz(A.bausteine.length, 'Baustein', 'Bausteine') + ' übernehmen' : 'Übernehmen';
  }
  function wendeImportAn(D) {
    var w;
    aendere(function (P) {
      w = TI.anwenden(P, D.A, D.modus);
      w.entfernt.forEach(function (id) { entfernePreisbaustein(P, id); });
    }, 'Import Preisbausteine' + (D.datei ? ' aus ' + D.datei : ''));
    if (!w) return;
    melde('Import: ' + w.neu + ' neu, ' + w.aktualisiert + ' aktualisiert' + (w.entfernt.length ? ', ' + w.entfernt.length + ' entfernt' : '') + (D.A.fehler.length ? ', ' + anz(D.A.fehler.length, 'Fehlerzeile', 'Fehlerzeilen') + ' ausgelassen' : '') + ' · Rückgängig mit Strg+Z');
  }
