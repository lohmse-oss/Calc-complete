  /* Felder: Eingaben mit Beschriftung über dem Feld, Verlaufszeile je Jahr, Auswahllisten. Jede Eingabe trägt ihren Pfad in der
   * Projektakte (data-p) und ihren Typ (data-t); der gemeinsame change-Handler (03-rahmen.js) liest sie und ändert über aendere(). */
  var NF_FREI = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 4 });
  function zeigWert(v, typ, o) {
    o = o || {};
    if (v === undefined || v === null || v === '') return '';
    if (typ === 'pct') return istZahl(v) ? (o.dez !== undefined ? nf(o.dez).format(v * 100) : NF_FREI.format(Math.round(v * 1e8) / 1e6)) : String(v);
    if (typ === 'zahl' || typ === 'euro') return istZahl(v) ? (o.dez !== undefined ? nf(o.dez).format(v) : NF_FREI.format(v)) : String(v);
    if (typ === 'ganz') return String(v);
    return String(v);
  }
  function pAttr(p) { return esc(Array.isArray(p) ? p.join('.') : p); }

  // Eingabe ohne Beschriftung (Tabellenzelle oder im Feld)
  function eingabe(p, typ, o) {
    o = o || {};
    var v = o.wert !== undefined ? o.wert : hole(S.P, p), kl = (o.klasse || '') + (typ === 'zahl' || typ === 'pct' || typ === 'euro' || typ === 'ganz' ? ' num' : '');
    // Prüfhinweis am Feld (U4): Rand in der Ampelfarbe; im Feld mit Beschriftung zeigt feld() den Text darunter, in Tabellen der Tooltip
    var pf = pruefAm(p), titel = o.titel || (pf && !o.beschr ? pf.text : '');
    if (pf) kl += ' pf-' + pf.ampel;
    kl += feldArtKlasse(p, v);
    var a = ' data-p="' + pAttr(p) + '" data-t="' + typ + '"' + (o.dez !== undefined ? ' data-dez="' + o.dez + '"' : '') + (o.label ? ' aria-label="' + esc(o.label) + '"' : '') +
      (o.id ? ' id="' + esc(o.id) + '"' : '') + (o.ro ? ' disabled' : '') + (titel ? ' title="' + esc(titel) + '"' : '') + (o.nach ? ' data-nach="' + esc(o.nach) + '"' : '') +
      (pf && pf.ampel === 'rot' ? ' aria-invalid="true"' : '') + (o.beschr ? ' aria-describedby="' + esc(o.beschr) + '"' : '');
    if (typ === 'wahl') {
      var werte = o.werte || [], gleich = function (w) { return v !== undefined && v !== null && String(w[0]) === String(v); }, hat = werte.some(gleich);
      return '<select class="' + esc(kl) + '"' + a + '>' + (o.leer !== false ? '<option value=""' + (v === undefined || v === null || v === '' ? ' selected' : '') + '>' + esc(o.leer || '–') + '</option>' : '') +
        (!hat && v !== undefined && v !== null && v !== '' ? '<option value="' + esc(v) + '" selected>' + esc(v) + ' (unbekannt)</option>' : '') +
        werte.map(function (w) { return '<option value="' + esc(w[0]) + '"' + (gleich(w) ? ' selected' : '') + '>' + esc(w[1]) + '</option>'; }).join('') + '</select>';
    }
    // standardJa: ohne Angabe gilt ja; abgehakt speichert false, angehakt entfernt die Angabe
    if (typ === 'bool') return '<input type="checkbox"' + a + (o.standardJa ? ' data-std-ja' : '') + ((o.standardJa ? v !== false : v) ? ' checked' : '') + '>';
    if (typ === 'datum') return '<input type="date" class="' + esc(kl) + '"' + a + ' value="' + esc(v || '') + '">';
    if (typ === 'textlang') return '<textarea class="' + esc(kl) + '"' + a + ' placeholder="' + esc(o.platzhalter || '') + '">' + esc(v || '') + '</textarea>';
    var inp = '<input type="text" class="' + esc(kl) + '"' + a + (typ !== 'text' ? ' inputmode="decimal"' : '') + ' value="' + esc(zeigWert(v, typ, o)) + '" placeholder="' + esc(o.platzhalter || '') + '" autocomplete="off">';
    var einheit = o.einheit || (typ === 'pct' ? '%' : typ === 'euro' ? '€' : '');
    return einheit ? '<span class="einheit' + (einheit.length > 2 ? ' lang' : '') + '">' + inp + '<span>' + esc(einheit) + '</span></span>' : inp;
  }
  // Erläuterung als ⓘ neben der Beschriftung (U9, Nr. 38): sichtbar beim Zeigen und bei Tastaturfokus, Esc schließt,
  // Klick hält sie offen (Touch). Die Eingabe bindet den Text über aria-describedby an.
  function tipp(tid, text, label) {
    return '<button type="button" class="tipp" tabindex="-1" aria-label="Erläuterung zu ' + esc(label) + '" aria-describedby="' + tid + '" aria-expanded="false">i</button>' +
      '<span class="tipp-text" role="tooltip" id="' + tid + '">' + text + '</span>';
  }
  // Erklärtexte am Begriff (Nr. 42): Ein Hinweis mit Klasse „tt“ wird nach dem Zeichnen zum Tooltip an einem Begriff.
  // data-an nennt den Begriff (Spaltenkopf, Beschriftung, Überschrift in derselben Karte; „@titel“ = Titel der Ansicht in der
  // Kopfzeile); ohne data-an hängt er an der letzten Überschrift davor. Findet sich kein Begriff, bleibt der Text sichtbar.
  var bgNr = 0;
  function ohneTrenn(t) { return String(t || '').replace(/­/g, '').replace(/\s+/g, ' ').trim(); }
  function begriffZiel(p) {
    var an = p.getAttribute('data-an'), karte = p.closest('.card, .ss, dialog') || $('#main');
    if (an === '@titel') return $('#h-titel');
    if (an) return [].slice.call(karte.querySelectorAll('th, label, .lbl, h3, h4, summary, b')).filter(function (e) { return ohneTrenn(e.textContent) === an || ohneTrenn(textVorn(e)) === an; })[0] || $('#h-titel');
    var hs = [].slice.call(karte.querySelectorAll('h3, h4')).filter(function (h) { return h.compareDocumentPosition(p) & 4; });
    return hs[hs.length - 1] || $('#h-titel');
  }
  function textVorn(e) { var t = [].slice.call(e.childNodes).filter(function (n) { return n.nodeType === 3 && n.textContent.trim(); })[0]; return t ? t.textContent : ''; }
  // Text eines Elements ohne die Tooltips darin (Überschrift als Name einer Tabelle, Beschriftung in Meldungen)
  function textOhneTipp(e) { if (!e) return ''; var c = e.cloneNode(true); $$('.tipp-text', c).forEach(function (x) { x.remove(); }); return c.textContent; }
  function begriffeMachen(wurzel) {
    $$('.hinweis.tt', wurzel).forEach(function (p) {
      var z = begriffZiel(p); if (!z) { p.classList.remove('tt'); return; }
      var vorh = z.querySelector(':scope > .bgw > .tipp-text');
      if (vorh) { vorh.insertAdjacentHTML('beforeend', '<span class="abs">' + p.innerHTML + '</span>'); p.remove(); return; }
      var tn = [].slice.call(z.childNodes).filter(function (n) { return n.nodeType === 3 && n.textContent.trim(); })[0];
      if (!tn) { p.classList.remove('tt'); return; }
      var id = 'bg-' + (++bgNr), w = document.createElement('span'), roh = tn.textContent, m = roh.match(/^(\s*)([\s\S]*?)(\s*)$/);
      w.className = 'bgw';
      w.innerHTML = '<button type="button" class="tipp begriff" tabindex="-1" aria-describedby="' + id + '" aria-expanded="false">' + esc(m[2]) + '</button>' +
        '<span class="tipp-text" role="tooltip" id="' + id + '"><span class="abs">' + p.innerHTML + '</span></span>';
      if (m[1]) z.insertBefore(document.createTextNode(m[1]), tn);
      z.insertBefore(w, tn);
      if (m[3]) z.insertBefore(document.createTextNode(m[3]), tn);
      z.removeChild(tn); p.remove();
      // Beschriftung eines Feldes: Die Eingabe nennt den Text ebenfalls (aria-describedby)
      var ein = z.tagName === 'LABEL' && z.htmlFor ? document.getElementById(z.htmlFor) : null;
      if (ein) ein.setAttribute('aria-describedby', ((ein.getAttribute('aria-describedby') || '') + ' ' + id).trim());
    });
  }
  function beschrVon() { return [].slice.call(arguments).filter(Boolean).join(' '); }
  // Feld mit Beschriftung über der Eingabe
  function feld(p, label, typ, o) {
    o = o || {};
    var id = 'f-' + pAttr(p).replace(/[^a-zA-Z0-9]/g, '-'), pf = pruefAm(p), hid = pf ? 'pfh-' + id.slice(2) : '', tid = o.erkl ? 'erk-' + id.slice(2) : '';
    var oo = mitO(o, { id: id, beschr: beschrVon(o.beschr, hid, tid) || undefined });
    var inner = typ === 'bool'
      ? '<label class="check">' + eingabe(p, typ, oo) + '<span>' + esc(o.text || label) + '</span></label>'
      : eingabe(p, typ, oo);
    var kopf = typ === 'bool' ? '<span class="lbl">' + esc(label) + '</span>' : '<label for="' + id + '">' + esc(label) + '</label>';
    return '<div class="feld' + (o.breit ? ' breit' : '') + (pf ? ' pf-feld' : '') + '">' + (tid ? '<div class="lk">' + kopf + tipp(tid, o.erkl, label) + '</div>' : kopf) +
      inner + annahmeChip(p) + (pf ? '<span class="pf-hint ' + pf.ampel + '" id="' + hid + '">' + esc(pf.text) + '</span>' : '') + '</div>';
  }
  function pruefAm(p) { return S.pruefFeld ? S.pruefFeld[Array.isArray(p) ? p.join('.') : p] || null : null; }
  function mitO(a, b) { var o = {}; Object.keys(a || {}).forEach(function (k) { o[k] = a[k]; }); Object.keys(b || {}).forEach(function (k) { o[k] = b[k]; }); return o; }
  // Nur Anzeige (gerechneter Wert)
  function anzeige(label, text, o) {
    o = o || {};
    return '<div class="feld' + (o.breit ? ' breit' : '') + '"><span class="lbl">' + esc(label) + '</span><div class="wert">' + text + '</div>' + (o.erkl ? '<span class="erkl">' + o.erkl + '</span>' : '') + '</div>';
  }

  // Verlaufszeile: ein Feld je Projektjahr. Leer heißt „wie Vorjahr“ (der Platzhalter zeigt den geltenden Wert),
  // ein gesetzter Wert, der vom Vorjahr abweicht, ist markiert. Ein einzelner Wert (Zahl) gilt für alle Jahre.
  // Stufe 2 der Jahreseingabe: Ab VERLAUF_KURZ_AB Jahren zeigt die Zeile nur das Startjahr und die Jahre mit eigenem Wert (Änderungen);
  // „⋯ alle Jahre“ klappt sie für diese Sitzung auf, „nur Änderungen“ wieder zu
  var VERLAUF_KURZ_AB = 6;
  S.vlOffen = {};
  function verlauf(p, label, typ, o) {
    o = o || {};
    var m = hole(S.P, p), js = jahre(), d = o.standard !== undefined ? o.standard : null, tid = o.erkl ? 'erk-v-' + pAttr(p).replace(/[^a-zA-Z0-9]/g, '-') : '';
    if (!js.length) return anzeige(label, '<span class="dim">Zuerst die Laufzeit festlegen</span>');
    var vk = pAttr(p), lang = js.length >= VERLAUF_KURZ_AB, kurz = lang && !S.vlOffen[vk], verborgen = 0;
    var zellen = js.map(function (j, i) {
      var gesetzt = m !== null && typeof m === 'object' ? m[j] : (i === 0 ? m : undefined);
      if (kurz && i > 0 && (gesetzt === undefined || gesetzt === null)) { verborgen++; return ''; }
      var gilt = jwVorjahr(typeof m === 'number' ? (function () { var x = {}; x[js[0]] = m; return x; })() : m, j, js, d);
      var vor = i ? jwVorjahr(typeof m === 'number' ? (function () { var x = {}; x[js[0]] = m; return x; })() : m, js[i - 1], js, d) : null;
      var abw = i > 0 && gesetzt !== undefined && gesetzt !== null && gesetzt !== vor;
      var leer = gesetzt === undefined || gesetzt === null;
      // Hinweis nur als Tooltip: Startwert/Standard im ersten Feld, „wie Vorjahr“ bzw. „geändert“ in den Folgejahren (U21)
      var vm = i === 0 ? (leer ? (d !== null ? 'Standardwert ' + zeigWert(d, typ, o) : 'nicht gesetzt') : 'Startwert, gilt weiter, solange die Folgejahre leer sind') : (leer ? 'leer: wie Vorjahr' : (abw ? 'geändert gegenüber Vorjahr' : 'gleich wie Vorjahr'));
      return '<div class="vj' + (abw ? ' abw' : '') + '"><span class="jl">' + j + (S.R && S.R.monate && S.R.monate[j] && S.R.monate[j] < 12 ? ' (' + zahl(S.R.monate[j], 1) + ' Mon.)' : '') + (abw ? ' <span class="vd" title="geändert gegenüber Vorjahr" aria-hidden="true">Δ</span>' : '') + '</span>' +
        '<input type="text" inputmode="decimal" data-p="' + pAttr(pfad(p).concat([String(j)])) + '" data-t="' + typ + '" data-vl="' + pAttr(p) + '" data-j0="' + js[0] + '"' + (o.dez !== undefined ? ' data-dez="' + o.dez + '"' : '') +
        ' aria-label="' + esc(label + ' ' + j + (abw ? ', geändert gegenüber Vorjahr' : '')) + '" title="' + esc(vm) + '"' + (tid ? ' aria-describedby="' + tid + '"' : '') + ' value="' + esc(gesetzt === undefined || gesetzt === null ? '' : zeigWert(gesetzt, typ, o)) + '" placeholder="' + esc(gilt === null || gilt === undefined ? '' : zeigWert(gilt, typ, o)) + '" autocomplete="off"></div>';
    }).join('');
    var lt = label + (o.einheit ? ' in ' + o.einheit : (typ === 'pct' ? ' in %' : '')), kopf = '<span class="lbl">' + esc(lt) + '</span>';
    var knopf = !lang ? '' : kurz
      ? '<button type="button" class="vl-knopf" data-act="vl-alle" data-vlp="' + vk + '" title="Alle ' + js.length + ' Jahre zeigen; leere Jahre gelten wie das Vorjahr" aria-label="' + esc(label) + ': alle ' + js.length + ' Jahre zeigen">⋯ alle Jahre' + (verborgen ? ' <span class="dim">(' + verborgen + ' wie Vorjahr)</span>' : '') + '</button>'
      : '<button type="button" class="vl-knopf" data-act="vl-kurz" data-vlp="' + vk + '" aria-label="' + esc(label) + ': nur Startjahr und Änderungen zeigen">nur Änderungen</button>';
    return '<div class="feld' + (o.breit !== false ? ' breit' : '') + '">' + (tid ? '<div class="lk">' + kopf + tipp(tid, o.erkl, label) + '</div>' : kopf) +
      '<div class="verlauf' + (kurz ? ' kurz' : '') + feldArtKlasse(p, m) + '" style="--vj:' + Math.min(kurz ? js.length - verborgen : js.length, 10) + '">' + zellen + '</div>' + annahmeChip(p) + knopf + '</div>';
  }
  // Ein Jahr einer Verlaufszeile als Tabellenzelle („leer = wie Vorjahr“, Platzhalter zeigt den geltenden Wert); Reihe = Tabellenzeile,
  // damit Strg+R, Fortschreiben und ein Excel-Bereich über Zeilen und Jahre wirken (Abnahme: Mengengerüst aus Excel)
  function jahrZelle(p, j, label, typ, o) {
    o = o || {};
    var m = hole(S.P, p), js = jahre(), mo = typeof m === 'number' ? (function () { var x = {}; x[js[0]] = m; return x; })() : m;
    var gesetzt = m !== null && typeof m === 'object' ? m[j] : (j === js[0] ? m : undefined), gilt = jwVorjahr(mo, j, js, null);
    var ix = js.indexOf(j), vor = ix > 0 ? jwVorjahr(mo, js[ix - 1], js, null) : null, neu = ix > 0 && gesetzt !== undefined && gesetzt !== null && gesetzt !== vor;
    return '<input type="text" inputmode="decimal" class="zelle kurz' + (neu ? ' abw' : '') + '" data-p="' + pAttr(pfad(p).concat([String(j)])) + '" data-t="' + typ + '" data-vl="' + pAttr(p) + '" data-j0="' + js[0] + '"' + (o.dez !== undefined ? ' data-dez="' + o.dez + '"' : '') +
      ' aria-label="' + esc(label + ' ' + j) + '" title="' + esc(gesetzt === undefined || gesetzt === null ? (j === js[0] ? 'nicht gesetzt' : 'leer: wie Vorjahr') : '') + '" value="' + esc(gesetzt === undefined || gesetzt === null ? '' : zeigWert(gesetzt, typ, o)) + '" placeholder="' + esc(gilt === null || gilt === undefined ? '' : zeigWert(gilt, typ, o)) + '" autocomplete="off">';
  }
  // Wert einer Verlaufszeile kurz: „4 → 3 ab 2029“
  function verlaufKurz(m, typ, o) {
    var js = jahre(); if (m === undefined || m === null) return '–';
    var fmt = function (v) { return typ === 'pct' ? pct(v, 1) : zahl(v, (o && o.dez) !== undefined ? o.dez : 2).replace(/,00$/, ''); };
    if (typeof m === 'number') return fmt(m);
    var t = [], letzt;
    // verglichen wird die Anzeige: Rechenreste wie 1,9999999999999964 gegenüber 2 sind keine Änderung
    js.forEach(function (j, i) { var v = jwVorjahr(m, j, js, null); if (v === null) return; var f = fmt(v); if (i === 0 || f !== letzt) t.push(i === 0 ? f : f + ' ab ' + j); letzt = f; });
    return t.join(' → ') || '–';
  }

  // Auswahlwerte mit Klartext
  var TEXTE = {
    block: { personal: 'Personal', fremdpersonal: 'Fremdpersonal', capex: 'Investitionen', opex: 'Betrieb & Leasing', fremd: 'Fremdleistungen', miete: 'Flächen & Miete', sopro: 'Sonderprozesse', implementierung: 'Implementierung' },
    art: { stueck: 'je Stück', stunde: 'je Stunde', monat: 'je Monat', jahr: 'je Jahr', einmal: 'einmalig', aufwand: 'nach Aufwand' },
    status: { plan: 'Planmenge', abruf: 'Abruf', unverbindlich: 'unverbindlich' },
    spitze: { fremd: 'Fremdpersonal', ueberstunden: 'Überstunden', befristet: 'befristet einstellen' },
    regel: { festpreis: 'Festpreis über die Laufzeit', jahr: 'Preis je Jahr', gleitklausel: 'Gleitklausel', kunde: 'Kundenformel' },
    verrechnung: { einmalpreis: 'Einmalpreis', umlage: 'Umlage auf die laufenden Preise', kombination: 'Einmalpreis und Umlage', keine: 'keine Verrechnung (mit Begründung)' },
    verwertung: { weiter: 'Weiterverwendung', verkauf: 'Verkauf oder Rücknahme', keine: 'keine Weiterverwendung' },
    bezug: { monat: 'je Monat', jahr: 'je Jahr', einmalig: 'einmalig', leistung: 'je Leistungseinheit', nutzung: 'je Einsatzstunde', ereignis: 'je Ereignis', pauschal: 'pauschal', kilometer: 'je Kilometer' },
    umlage: { jahr1: 'im ersten Jahr', laufzeit: 'anteilig über die Laufzeit' },
    team: { standort: 'Standortteam', anlauf: 'Anlaufteam' },
    herkunft: { eigen: 'Eigenpersonal', fremd: 'Fremdpersonal' },
    bedarf: { pzt: 'Übernahme aus dem Prozesszeitentool', brutto: 'Brutto-FTE (Köpfe)', netto: 'FTE netto mit Bruttofaktor', stunden: 'Einsatzstunden je Jahr' },
    bedarfKurz: { pzt: 'aus dem Prozesszeitentool', brutto: 'Brutto-FTE von Hand', netto: 'netto mit Bruttofaktor', stunden: 'aus Einsatzstunden' },
    opexArt: { leasing: 'Leasing', verbrauch: 'Verbrauch' },
    ausweis: { selbstkosten: 'Selbstkosten', kundensaetze: 'mit Sätzen des Kunden' },
    satz: { gewinn: 'Gewinn', risiko: 'Risiko', hv: 'HV', bu: 'BU', nl: 'NL', verhandlung: 'Verhandlung' },
    satzLang: { gewinn: 'Gewinn', risiko: 'Risiko', hv: 'Umlage Hauptverwaltung', bu: 'Umlage Business Unit', nl: 'Umlage Niederlassung', verhandlung: 'Verhandlungsaufschlag' },
    quelle: { kalkulation: 'kalkuliert', hand: 'von Hand', bezug: 'Bezug', staffel: 'Staffel', stundensatz: 'Stundensatz', regiesatz: 'Regiesatz' }
  };
  function werteVon(map, liste) { return (liste || Object.keys(map)).map(function (k) { return [k, map[k] || k]; }); }

  // Neue Kennung im Namensraum der Kostenpositionen bzw. der Liste
  function neueId(praefix, listen) {
    var vergeben = {};
    (listen || ['personal', 'overhead', 'capex', 'positionen']).forEach(function (l) { (S.P[l] || []).forEach(function (x) { vergeben[x.id] = true; }); });
    vergeben.implementierung = vergeben.abschluss = vergeben.umlaufvermoegen = vergeben.massnahmen = true;
    for (var i = 1; ; i++) if (!vergeben[praefix + i]) return praefix + i;
  }
  // Kostenposition löschen: Verteilung mitnehmen; Preisbaustein löschen: Verweise in der Verteilung und in Bezügen entfernen
  function entferneKostenposition(P, id) {
    if (P.verteilung) delete P.verteilung[id];
    (P.massnahmen || []).forEach(function (m) { if (m.ziel === id) { delete m.ziel; delete m.ausgangswert; } });
    (P.implementierung && P.implementierung.team || []).forEach(function (t) { if (t.funktion === id) delete t.funktion; });
    if (P.verteilung && !Object.keys(P.verteilung).length) delete P.verteilung;
  }
  function entfernePreisbaustein(P, id) {
    Object.keys(P.verteilung || {}).forEach(function (k) {
      var v = P.verteilung[k];
      ['anteile', 'treiber', 'korrektur'].forEach(function (f) { if (v[f]) { delete v[f][id]; if (!Object.keys(v[f]).length) delete v[f]; } });
    });
    (P.preise || []).forEach(function (p) { if (p.bezug && p.bezug.id === id) delete p.bezug; });
    (P.fahrten || []).forEach(function (l) { if (l.preisbaustein === id) delete l.preisbaustein; });
    var R = P.risiko;
    if (R && R.ereignisse) R.ereignisse.forEach(function (e) { if (e.preise) e.preise = e.preise.filter(function (x) { return x !== id; }); });
  }

  // Tooltips der Erläuterungen: Klick hält offen, Esc schließt, Ausrichtung nach rechts, wenn der Platz fehlt
  function tippLage(b) {
    var t = b.nextElementSibling, m = document.querySelector('main'); if (!t || !m) return;
    // Titel in der Kopfzeile: Die Kopfzeile schneidet ab, der Text steht deshalb fest unter dem Begriff
    if (b.closest('#h-titel')) { var r = b.getBoundingClientRect(); t.style.left = Math.max(8, r.left) + 'px'; t.style.top = (r.bottom + 10) + 'px'; return; }
    t.classList.toggle('rechts', b.getBoundingClientRect().left + 300 > m.getBoundingClientRect().right - 8);
  }
  function tippeZu(ausser) { $$('.tipp.offen').forEach(function (b) { if (b !== ausser) { b.classList.remove('offen'); b.setAttribute('aria-expanded', 'false'); } }); }
  document.addEventListener('mouseover', function (e) { var b = e.target.closest && e.target.closest('.tipp'); if (b) tippLage(b); });
  document.addEventListener('focusin', function (e) { if (e.target.classList && e.target.classList.contains('tipp')) tippLage(e.target); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.tipp');
    tippeZu(b);
    if (!b) return;
    var auf = !b.classList.contains('offen');
    b.classList.toggle('offen', auf); b.classList.toggle('zu', !auf); b.setAttribute('aria-expanded', auf ? 'true' : 'false'); tippLage(b);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    tippeZu(null);
    $$('.tipp:hover, .tipp:focus').forEach(function (b) { b.classList.add('zu'); });
  });
  ['mouseout', 'focusout'].forEach(function (ev) { document.addEventListener(ev, function (e) { if (e.target.classList && e.target.classList.contains('tipp')) e.target.classList.remove('zu'); }); });
