// F1 zeigt die Erklärung zum Feld. Tab geht nur von Eingabe zu Eingabe: Die Begriffe mit Erklärung (button.tipp) tragen deshalb tabindex="-1".
// F1 im Feld öffnet die nächstgelegene Erklärung (Beschriftung, Spaltenkopf, Überschrift), F1 und Umschalt+F1 blättern weiter und zurück,
// Esc führt zurück ins Feld. Gleiche Datei in Prozesszeitentool 3 und Kalkulationstool.
var ERKL_HERKUNFT = null;
function erklIst(el) { return !!(el && el.classList && el.classList.contains('tipp')); }
// Was in einem zugeklappten Block steht, hat eine Fläche, lässt sich aber nicht ansteuern
function erklSichtbar(e) { return e.checkVisibility ? e.checkVisibility() : e.getClientRects().length > 0; }
function erklAlle() {
  var D = document.querySelectorAll('dialog[open]'), wo = D.length ? D[D.length - 1] : document;
  return Array.prototype.filter.call(wo.querySelectorAll('button.tipp'), function (b) { return erklSichtbar(b); });
}
function erklSpaltenkopf(td) {
  var tab = td.closest('table'), kopf = tab && tab.tHead && tab.tHead.rows[tab.tHead.rows.length - 1], x = 0, i, c;
  if (!kopf) return null;
  for (c = td.previousElementSibling; c; c = c.previousElementSibling) x += c.colSpan || 1;
  for (i = 0; i < kopf.cells.length; i++) { x -= kopf.cells[i].colSpan || 1; if (x < 0) return kopf.cells[i].querySelector('button.tipp'); }
  return null;
}
function erklZu(el) {
  var L = erklAlle(), n, da, k;
  function drin(b) { return n.contains(b); }
  function davor(b) { return b.compareDocumentPosition(el) & 4; }
  for (n = el; n && n !== document.body; n = n.parentElement) {
    da = L.filter(drin);
    if (da.length) return da.filter(davor).pop() || da[0];
    k = /^T[DH]$/.test(n.tagName) ? erklSpaltenkopf(n) : null; if (k) return k;
  }
  return L[0] || null;
}
function erklMerke(el) {
  var a = el && el.getAttribute ? ['data-p', 'data-fk', 'id'].filter(function (x) { return el.getAttribute(x); })[0] : null;
  return el && el !== document.body ? { el: el, sel: a ? '[' + a + '="' + el.getAttribute(a).replace(/["\\]/g, '\\$&') + '"]' : null } : null;
}
function erklFinde(h) { return !h ? null : document.contains(h.el) ? h.el : h.sel ? document.querySelector(h.sel) : null; }
function erklZeige(b) { if (!b) return; b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' }); }
function erklWeiter(b, d) { var L = erklAlle(), i = L.indexOf(b); erklZeige(L[(i + d + L.length) % L.length]); }
// Das Neuzeichnen nach der Übernahme nimmt der Erklärung den Fokus wieder weg: dann noch einmal zeigen
function erklBald(ms) {
  setTimeout(function () {
    var a = document.activeElement;
    if (ERKL_HERKUNFT && (!a || a === document.body || a.tagName === 'DIALOG')) erklZeige(erklZu(erklFinde(ERKL_HERKUNFT) || document.body));
  }, ms);
}
// Ein Dialog beginnt im ersten Eingabefeld, nicht auf einer Erklärung, die seinen Inhalt verdeckt. Aufruf nach showModal.
function erklDialog(d) {
  if (!erklIst(document.activeElement)) return;
  var L = Array.prototype.filter.call(d.querySelectorAll('input:not([type=hidden]), select, textarea, button'), function (e) { return !erklIst(e) && !e.disabled && erklSichtbar(e); });
  var z = L.filter(function (e) { return e.tagName !== 'BUTTON'; })[0] || L[0];
  if (z) z.focus({ preventScroll: true });
}
document.addEventListener('keydown', function (e) {
  var el = document.activeElement;
  if (e.key === 'F1' && !e.ctrlKey && !e.altKey && !e.metaKey) {
    e.preventDefault();
    if (erklIst(el)) { erklWeiter(el, e.shiftKey ? -1 : 1); return; }
    ERKL_HERKUNFT = erklMerke(el);
    if (!ERKL_HERKUNFT) { erklZeige(erklAlle()[0]); return; }
    el.blur();   // eine getippte Eingabe zuerst übernehmen; das Werkzeug zeichnet danach neu
    [30, 120, 300].forEach(erklBald);
  } else if (e.key === 'Escape' && erklIst(el) && ERKL_HERKUNFT) {
    var z = erklFinde(ERKL_HERKUNFT); ERKL_HERKUNFT = null; if (!z) return;
    e.preventDefault(); e.stopPropagation();
    z.focus({ preventScroll: true }); if (z.select && z.type === 'text') z.select();
  }
}, true);
