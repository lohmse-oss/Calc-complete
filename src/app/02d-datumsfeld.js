// Datumsfelder: schnell tippen, nie ein falsches Jahr. Gleiche Datei in Prozesszeitentool 3, Kalkulationstool und Leitstand.
// - Chrome und Edge melden beim Tippen nach jeder Ziffer ein fertiges Datum (input und change). Übernimmt das Werkzeug den Wert sofort
//   und zeichnet neu, springt die Eingabe zurück in den Tag. Solange getippt wird, halten wir beides zurück und geben es beim
//   Verlassen oder mit Enter einmal weiter. Die Wahl im Kalender (Maus) geht sofort durch.
// - „1.4.28“, „1/4/2028“ und „1.4.“ (Jahr bleibt): Der Browser überliest den Punkt. Beim ersten Trennzeichen wird das Feld deshalb zum
//   Textfeld und beim Verlassen wieder zum Datumsfeld. Nur Ziffern („01042028“, „010428“) liest der Browser selbst.
// - „2028-04-01“: nach vier Ziffern und dem Bindestrich ebenfalls als Text. Gesperrte Felder bleiben, wie sie sind.
// - Jahre mit zwei Stellen liegen ab 2000. Was kein Datum zwischen 1900 und 2199 ist, wird gemeldet, und der alte Wert bleibt.
// - Einfügen liest dieselben Schreibweisen und 2028-04-01.
function datumFeld(el) { return !!(el && el.tagName === 'INPUT' && (el.type === 'date' || el._datumText)); }
// Nicht über document.activeElement prüfen: Während change steht der Fokus in Chrome formal auf body.
function datumGetippt(el) { return datumFeld(el) && !!(el._datumTippt || el._datumText); }
function datumIso(j, m, t) {
  if (j < 100) j += 2000;
  var d = new Date(Date.UTC(j, m - 1, t));
  if (j < 1900 || j > 2199 || d.getUTCMonth() !== m - 1 || d.getUTCDate() !== t) return null;
  return d.toISOString().slice(0, 10);
}
// Getipptes oder eingefügtes Datum → 'JJJJ-MM-TT' | null; alt: bisheriges Datum für ein weggelassenes Jahr
function datumLesen(text, alt) {
  var t = String(text || '').replace(/\s/g, ''), m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
  if (m) return datumIso(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[.,\/-](\d{1,2})(?:[.,\/-](\d{2}|\d{4})?)?$/.exec(t) || /^(\d{2})(\d{2})(\d{2}|\d{4})$/.exec(t);
  if (!m) return null;
  if (!m[3] && !alt) return null;
  return datumIso(m[3] ? +m[3] : +alt.slice(0, 4), +m[2], +m[1]);
}
// Je Werkzeug gibt es eine der beiden Meldungen
function datumMelden(text) {
  if (typeof melde === 'function') melde(text); else if (typeof meldung === 'function') meldung(text, 'fehler');   // eslint-disable-line no-undef
}
function datumUmbau(el, typ, wert) {
  var aktiv = document.activeElement === el;
  el._datumUmbau = true; el.type = typ; el.value = wert;
  if (aktiv && document.activeElement !== el) el.focus({ preventScroll: true });
  el._datumUmbau = false;
}
function datumAlsText(el, text) {
  el._datumText = true; datumUmbau(el, 'text', text);
  el.setSelectionRange(text.length, text.length);
}
function datumZurueck(el, wert) { el._datumText = false; datumUmbau(el, 'date', wert); }
// Wert des Felds nach dem Tippen: gültiges Datum, '' (geleert) oder null (kein Datum)
function datumWert(el) {
  if (el._datumText) return el.value.trim() ? datumLesen(el.value, el._datumAlt) : '';
  if (el.validity && el.validity.badInput) return null;
  var t = el.value.split('-');
  return el.value ? datumIso(+t[0], +t[1], +t[2]) : '';
}
function datumSetzen(el, wert) {
  if (el._datumText) datumZurueck(el, wert); else if (el.value !== wert || !wert) el.value = wert;
  el._datumTippt = false; el._datumZiffern = '';
}
function datumSenden(el) {
  el._datumAlt = el.value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}
// false: kein gültiges Datum, der alte Wert steht wieder da
function datumWeiter(el) {
  if (!datumGetippt(el)) return true;
  var roh = el._datumText ? el.value.trim() : '', wert = datumWert(el), alt = el._datumAlt || '';
  datumSetzen(el, wert === null ? alt : wert);
  if (wert === null) datumMelden((roh ? '„' + roh + '“ ist kein gültiges Datum' : 'Das Datum ist unvollständig oder ungültig') + '. Beispiel: 1.4.28');
  else if (wert !== alt) datumSenden(el);
  return wert !== null;
}
// Bisheriges Datum vor der ersten Taste: Das Werkzeug kann es im aktiven Feld geändert haben, zum Beispiel mit Rückgängig. Sonst gilt
// dasselbe Datum, noch einmal getippt, als unverändert und geht verloren
function datumStand(el) { if (!datumGetippt(el)) el._datumAlt = el.value; }
// Erstes Trennzeichen nach den Ziffern: Anfang für das Textfeld oder ''. „2028-“ ist ein Jahr; der Browser läse 20 als Tag
function datumAnfang(ziffern, taste) {
  if (/^[.,\/-]$/.test(taste) && /^\d{1,2}$/.test(ziffern)) return ziffern + '.';
  return taste === '-' && /^(19|20|21)\d\d$/.test(ziffern) ? ziffern + '-' : '';
}
function datumFrei(el) { return datumFeld(el) && !el.readOnly && !el.disabled; }
function datumTaste(e) {
  var el = e.target; if (!datumFrei(el) || e.ctrlKey || e.metaKey || e.altKey) return;
  datumStand(el);
  if (e.key === 'Enter') { if (!datumWeiter(el)) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
  if (e.key === 'Escape') { if (datumGetippt(el)) datumSetzen(el, el._datumAlt || ''); return; }
  if (el._datumText || e.key === 'Tab') { el._datumZiffern = null; return; }
  var anfang = datumAnfang(el._datumZiffern || '', e.key);
  if (anfang) { e.preventDefault(); datumAlsText(el, anfang); return; }
  el._datumTippt = true;
  // Nach Pfeil oder Löschen ist offen, in welchem Teil des Datums die Ziffern landen: dann liest nur der Browser
  if (/^\d$/.test(e.key)) { if (el._datumZiffern !== null) el._datumZiffern = (el._datumZiffern || '') + e.key; }
  else if (e.key.length > 1 && e.key !== 'Shift') el._datumZiffern = null;
}
function datumHalte(e) { if (e.isTrusted && datumGetippt(e.target)) e.stopImmediatePropagation(); }
function datumEinfuegen(e) {
  var el = e.target; if (!datumFrei(el) || !e.clipboardData) return;
  datumStand(el);
  var text = e.clipboardData.getData('text/plain').trim(), wert = datumLesen(text, el._datumAlt);
  e.preventDefault(); e.stopImmediatePropagation();
  if (!wert) { datumMelden('„' + text.slice(0, 30) + '“ ist kein gültiges Datum. Beispiel: 1.4.28'); return; }
  datumSetzen(el, wert); datumSenden(el);
}
window.addEventListener('keydown', datumTaste, true);
window.addEventListener('input', datumHalte, true);
window.addEventListener('change', datumHalte, true);
window.addEventListener('paste', datumEinfuegen, true);
window.addEventListener('mousedown', function (e) { if (datumFeld(e.target) && !e.target._datumText) e.target._datumZiffern = ''; }, true);
window.addEventListener('focusin', function (e) { var el = e.target; if (datumFeld(el) && !el._datumUmbau) { el._datumAlt = el.value; el._datumZiffern = ''; } }, true);
window.addEventListener('focusout', function (e) { var el = e.target; if (datumFeld(el) && !el._datumUmbau) datumWeiter(el); }, true);
