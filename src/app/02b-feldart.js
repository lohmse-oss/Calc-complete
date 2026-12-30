  /* Feldarten (Nr. 69): Pflicht, Kann und „nur Information“ sind am Feld zu erkennen; Felder ohne Wirkung auf den Preis stehen eingeklappt.
   * Die Art hängt am Pfad in der Projektakte, damit Karten und Tabellen gleich zeigen. */
  var FELD_PFLICHT = [/^zeitraum\.(sop|eop)$/, /^kalender\.feiertage/, /^lohn\.(tarif\.|svAG$)/, /^saetze\.standard\.(gewinn|risiko|hv|bu|nl)$/, /^(zielmarge|kapital\.zins)$/,
    /^overhead\.\d+\.(name|jahresgehalt|fte)/, /^capex\.\d+\.(name|preis|menge|vonJahr)$/, /^positionen\.\d+\.(name|preisMonat|menge)/, /^preise\.\d+\.(name|mengen)/, /^implementierung\.(abschluss\.)?(einmalAnteil|begruendung)$/,
    /^zielvorgaben\.\d+\.(art|wert)$/, /^nlVorschlag\.(managementkosten|umsatz)$/, /^personal\.\d+\.name$/];
  var FELD_INFO = [/^kopf\./, /^zeitraum\.(vergabe|preiseBis)$/, /^stammdatenStand$/, /^ergebnis\./, /^(personal\.\d+\.dienstleister|capex\.\d+\.kategorie|preise\.\d+\.pcf|zuschlagswerk\.name|schichtmodelle\.\d+\.name)$/, /^(personal|overhead|capex|positionen|preise)\.\d+\.los$/,
    /^zielvorgaben\.\d+\.(quelle|herkunft)$/, /^nlVorschlag\.quelle$/];
  function feldArt(p) {
    var t = Array.isArray(p) ? p.join('.') : String(p), m = /^personal\.(\d+)\.(lg|stundensatz)/.exec(t);
    if (m) return ((S.P.personal || [])[+m[1]] || {}).herkunft === 'fremd' ? (m[2] === 'stundensatz' ? 'pflicht' : 'kann') : (m[2] === 'lg' ? 'pflicht' : 'kann');
    if (FELD_PFLICHT.some(function (r) { return r.test(t); })) return 'pflicht';
    return FELD_INFO.some(function (r) { return r.test(t); }) ? 'info' : 'kann';
  }
  function feldArtKlasse(p, v) { var a = feldArt(p); return a === 'kann' ? '' : ' fa-' + a + (a === 'pflicht' && !hatWert(v) ? ' fa-leer' : ''); }
  // Felder ohne Wirkung auf die Rechnung: eingeklappt, der Zustand bleibt für die Sitzung
  function infoFelder(id, html) {
    return html ? '<details class="fa-mehr" data-info="' + id + '"' + (S.offen['info-' + id] ? ' open' : '') + '><summary title="Angaben ohne Wirkung auf Kosten und Preise">Nur Information</summary><div class="felder">' + html + '</div></details>' : '';
  }
  function losFeld(b) { return zeige('lose') ? feld(b.concat('los'), 'Los oder Bereich', 'text') : ''; }
  document.addEventListener('toggle', function (e) { var t = e.target, k = t.getAttribute && t.getAttribute('data-info'); if (k) S.offen['info-' + k] = t.open; }, true);
  function feldLegende(main) {
    var ak = main.querySelector('.ak'); if (!ak || !main.querySelector('.fa-pflicht')) return;
    ak.insertAdjacentHTML('beforeend', '<div class="fa-legende" title="Pflicht: Die Kalkulation braucht den Wert; orange, solange er fehlt. Kann: leer gilt der angezeigte Standard. Nur Information: keine Wirkung auf Kosten und Preise."><span><i class="p"></i>Pflicht</span><span><i class="k"></i>Kann</span><span><i class="n"></i>nur Information</span></div>');
  }
