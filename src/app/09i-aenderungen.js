  // ───── Geänderte Eingaben lesbar (Nr. 98) ─────
  // V.fachlich liefert die Änderungen ohne Verwaltungsfelder und Rechenreste, Jahre je Feld zusammengefasst. Hier bekommen sie Namen:
  // Bezeichnung des Eintrags statt Kennung, Feldname wie in der Oberfläche, sonst der Anfang der Beschreibung aus dem Schema.
  var BEZ_TEXT = Object.assign({ saetze: 'Zuschläge', standard: 'Standard', verteilung: 'Verteilung', anteile: 'Anteil', treiber: 'Gewicht', fix: 'Fixanteil', mindest: 'Mindestbesetzung', stufe: 'Stufe', korrektur: 'Korrektur',
    pausenStunden: 'Pausenstunden', mindestbesetzungStunden: 'Stunden der Mindestbesetzung', zeitarten: 'Stunden nach Zeitart', werktag: 'Werktag', werktagNacht: 'Werktag nachts', samstag: 'Samstag', samstagNacht: 'Samstag nachts', sonntag: 'Sonntag', sonntagNacht: 'Sonntag nachts', feiertag: 'Feiertag', feiertagNacht: 'Feiertag nachts', arbeitszeit: 'Arbeitszeit je Kopf', zeitraum: 'Laufzeit', sop: 'Start (SOP)', eop: 'Ende',
    zielmarge: 'Ziel-EBITA-Marge', gpMindest: 'Mindest-GP-Marge', lohn: 'Lohn', tarif: 'Stundenlohn Lohngruppe', steigerung: 'Steigerung', svAG: 'Sozialversicherung Arbeitgeber', kalender: 'Kalender', kopf: 'Projekt',
    bearbeiter: 'Bearbeiter', kunde: 'Kunde', standort: 'Standort', nummer: 'Nummer', risiko: 'Risiko', gewinn: 'Gewinn', verhandlung: 'Verhandlung', hv: 'Hauptverwaltung', bu: 'Business Unit', nl: 'Niederlassung', preisVonHand: 'Preis von Hand',
    baender: 'Mengenbänder', begruendung: 'Begründung', herkunft: 'Herkunft', bezug: 'Berechnungsart', bezugsgroesse: 'Bezug', istkosten: 'Abrechnung nach Ist-Kosten', einsatzstunden: 'Einsatzstunden', bereichStunden: 'Stunden je Bereich', preiseBis: 'Preise gelten bis', bestaetigt: 'Bestätigung', implementierung: 'Implementierung', anlauf: 'Anlauf' }, FELD_TEXT);
  var BEZ_PCT = /^(schichtzuschlag|schichtzuschlagSteuerfrei|zielmarge|gpMindest|inflation|steigerung|svAG|uvAG|praemien|gewinn|risiko|hv|bu|nl|verhandlung|handling|zuschlag|zinsen)$/;
  function gross(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function bezVon(k, d) {
    if (Object.prototype.hasOwnProperty.call(BEZ_TEXT, k)) return BEZ_TEXT[k];
    var t = d && typeof d.text === 'string' ? d.text.replace(/`/g, '').split(/[:;(,–]| z\. B\./)[0].trim() : '';
    return t ? gross(t) : k;
  }
  // Bezeichnung zu einer Kennung aus einem der beiden Projekte
  function nameZu(id, Ps) {
    for (var a = 0; a < Ps.length; a++) for (var l in LISTE_TEXT) {
      var x = ((Ps[a] || {})[l] || []).filter(function (y) { return y.id === id; })[0]; if (x && x.name) return x.name;
    }
    return '';
  }
  function schemaKind(d, t) { return !d ? null : d.typ === 'objekt' ? d.felder[t.k] : d.typ === 'liste' ? d.eintrag : d.typ === 'je' ? d.wert : null; }
  function listenOrt(t, x) { var b = t.k === 'positionen' && x && TEXTE.block[x.block]; return b || LISTE_TEXT[t.k] || ''; }
  function eintragName(roh, id, Ps) { return (roh && (roh.name || roh.titel || roh.label)) || nameZu(id, Ps) || id; }
  // Weg durch das Schema: { ort: Eintrag, feld: Beschriftung, d: Beschreibung des letzten Felds, k: sein Schlüssel }
  function aendOrt(e, Ps) {
    var d = SC.SCHEMA, wo = [], name = '', letzter = '', liste = null;
    e.teile.forEach(function (t, i) {
      var vater = d; d = schemaKind(d, t); letzter = t.k;
      if (t.id) { name = eintragName(e.eintrag, t.k, Ps); wo = [i === 1 && liste ? listenOrt(liste, e.eintrag) : wo.join(' · ')].filter(Boolean); return; }
      if (vater && vater.typ === 'je') { wo.push(nameZu(t.k, Ps) || TEXTE.block[t.k] || bezVon(t.k)); return; }
      if (i === 0) liste = t;
      wo.push(bezVon(t.k, d));
    });
    return { ort: name, feld: wo.join(' · '), d: d, k: letzter };
  }
  function aendWert(v, o, Ps) {
    if (v === undefined || v === null || v === '') return '–';
    if (typeof v === 'boolean') return v ? 'ja' : 'nein';
    if (typeof v === 'number') return (o.d && o.d.max === 1) || BEZ_PCT.test(o.k) ? zeigWert(Math.round(v * 1e6) / 1e6, 'pct') + ' %' : Math.abs(v) < 1 ? v.toLocaleString('de-DE', { maximumSignificantDigits: 5 }) : NF_FREI.format(+v.toPrecision(8));
    if (typeof v === 'string') return kuerze((TEXTE[o.k] || {})[v] || (o.d && o.d.verweis && nameZu(v, Ps)) || (o.d && o.d.typ === 'datum' ? datumDe(v) : v), 60);
    if (Array.isArray(v)) return anz(v.length, 'Eintrag', 'Einträge');
    return 'gesetzt';
  }
  // Werte je Jahr: ein Wert für alle genannten Jahre oder „2028: 5 · 2029: 6“
  function aendJahre(e, seite, o, Ps) {
    if (!e.jahre) return aendWert(e[seite], o, Ps);
    var W = e.jahre.map(function (j) { return aendWert(e[seite][j], o, Ps); });
    if (W.every(function (w) { return w === W[0]; })) return W[0] + (W[0] === '–' ? '' : ' (' + e.jahre[0] + (e.jahre.length > 1 ? '–' + e.jahre[e.jahre.length - 1] : '') + ')');
    return e.jahre.map(function (j, i) { return j + ': ' + W[i]; }).join(' · ');
  }
  function aendZeile(e, A, B) {
    var Ps = [B, A], o = aendOrt(e, Ps), ganz = e.art !== 'wert';
    var alt = e.art === 'neu' ? '–' : ganz ? 'vorhanden' : aendJahre(e, 'alt', o, Ps), neu = e.art === 'weg' ? 'entfernt' : ganz ? 'neu angelegt' : aendJahre(e, 'neu', o, Ps);
    if (alt === neu) neu = 'geändert';
    return '<tr><td class="name">' + esc(o.ort || o.feld) + (o.ort ? '<span class="sub">' + esc(o.feld) + '</span>' : '') + '</td><td>' + esc(alt) + '</td><td>' + esc(neu) + '</td></tr>';
  }
  function aendTabelle(A, B, kopfAlt, kopfNeu, max) {
    var L = V.fachlich(A, B), rest = L.length - max;
    return { anzahl: L.length, html: !L.length ? '<p class="hinweis">Keine.</p>' : '<div class="tw aend"><table class="tb"><thead><tr><th>Eingabe</th><th>' + kopfAlt + '</th><th>' + kopfNeu + '</th></tr></thead><tbody>' +
      L.slice(0, max).map(function (e) { return aendZeile(e, A, B); }).join('') + '</tbody></table></div>' + (rest > 0 ? '<p class="hinweis">… und ' + rest + ' weitere.</p>' : '') };
  }
