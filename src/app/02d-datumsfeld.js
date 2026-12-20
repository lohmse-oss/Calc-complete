// Datumsfelder: Chrome und Edge melden beim Tippen nach jeder Ziffer ein fertiges Datum (input und change). Übernimmt das
// Werkzeug den Wert sofort und zeichnet neu, springt die Eingabe zurück in den Tag – ein Jahr wie 2035 lässt sich nicht tippen.
// Solange im Feld getippt wird, halten wir input und change zurück und geben sie beim Verlassen oder mit Enter einmal weiter.
// Die Wahl im Kalender (Maus) geht sofort durch. Gleiche Datei: Prozesszeitentool 2.x und 3, Kalkulationstool.
var DATUM_OFFEN = null;
// Nicht über document.activeElement prüfen: Während change steht der Fokus in Chrome formal auf body.
function datumGetippt(el) { return !!(el && el.tagName === 'INPUT' && el.type === 'date' && el._datumTippt); }
function datumHalte(e) { if (e.isTrusted && datumGetippt(e.target)) { DATUM_OFFEN = e.target; e.stopImmediatePropagation(); } }
function datumWeiter(el) {
  el._datumTippt = false;
  if (DATUM_OFFEN !== el) return;
  DATUM_OFFEN = null;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}
window.addEventListener('keydown', function (e) {
  var el = e.target; if (!el || el.tagName !== 'INPUT' || el.type !== 'date') return;
  if (e.key === 'Enter') datumWeiter(el);
  else if (e.key !== 'Tab' && e.key !== 'Escape') el._datumTippt = true;
}, true);
window.addEventListener('input', datumHalte, true);
window.addEventListener('change', datumHalte, true);
window.addEventListener('focusout', function (e) { var el = e.target; if (el && el.tagName === 'INPUT' && el.type === 'date') datumWeiter(el); }, true);
