  /* Hinweise (title) im weißen Kasten – wie in den anderen Werkzeugen der gemeinsamen Gestaltung (ENTSCHEIDUNGEN Nr. 59).
   * Die Texte stehen weiter als title im Markup; titelTippUebernimm macht daraus data-tip, damit der Browser nicht zusätzlich seinen
   * eigenen Tooltip zeigt. Für Vorleseprogramme bleibt der Text erhalten: bei Zeichenknöpfen ohne Namen (‹, ×) als Name (aria-label),
   * sonst als Beschreibung (aria-description; solange der Kasten steht, zusätzlich aria-describedby).
   * Gezeigt wird unter dem Element: beim Zeigen nach 500 ms, bei Tastaturfokus sofort (Felder nur beim Zeigen: dort zeigt die
   * Wirkung am Feld ihren eigenen Kasten), am Fensterrand eingerückt. Escape, Rollen, Klick und Eingabe schließen.
   * Gekürzte Textzellen in Tabellen zeigen ihren vollen Text im selben Kasten.
   * Erläuterungen (ⓘ) und Begriffe (02-felder.js) und die Diagramm-Tooltips (data-dia, 08-preisbildung.js) bleiben eigene Kästen
   * in derselben Gestalt. */
  var TITELTIPP = { el: null, wartet: null, zeit: 0, zeiger: 'mouse' }, TITELTIPP_WARTE = 500, TITELTIPP_RAND = 8;

  function titelTippKasten() { return document.getElementById('tipp-kasten'); }
  function titelTippText(el) { return el.getAttribute('data-tip') || ''; }
  function titelTippIstName(el, t) { return el.getAttribute('aria-label') === t; }
  function titelTippBeschreibe(el, t) {
    if (titelTippIstName(el, t)) return;
    if (el.tagName === 'BUTTON' && !el.hasAttribute('aria-label') && !/[A-Za-zÄÖÜäöüß0-9]/.test(el.textContent)) el.setAttribute('aria-label', t);
    else el.setAttribute('aria-description', t);
  }
  function titelTippUebernimmEins(el) {
    var t = el.getAttribute('title');
    el.removeAttribute('title');
    if (!t) { el.removeAttribute('data-tip'); el.removeAttribute('aria-description'); return; }
    el.setAttribute('data-tip', t);
    titelTippBeschreibe(el, t);
  }
  // Nach jedem Zeichnen (MutationObserver): title übernehmen, verwaisten Kasten schließen
  function titelTippUebernimm() {
    Array.prototype.forEach.call(document.querySelectorAll('[title]'), titelTippUebernimmEins);
    var z = TITELTIPP.el || TITELTIPP.wartet;
    if (z && !document.contains(z)) titelTippAus();
  }
  // Text eines Hinweises, auch wenn er gerade erst gesetzt wurde (title) oder schon übernommen ist (data-tip)
  function titelVon(el) { return el.getAttribute('title') || el.getAttribute('data-tip') || ''; }

  // Linksbündig unter dem Element; passt das nicht ins Fenster, nach links gerückt und über dem Element
  function titelTippOrt(k, r) {
    var x = Math.min(r.left, window.innerWidth - k.offsetWidth - TITELTIPP_RAND), y = r.bottom + TITELTIPP_RAND;
    if (y + k.offsetHeight > window.innerHeight - TITELTIPP_RAND) y = r.top - k.offsetHeight - TITELTIPP_RAND;
    k.style.left = Math.max(TITELTIPP_RAND, x) + 'px';
    k.style.top = Math.max(TITELTIPP_RAND, y) + 'px';
  }
  function titelTippZeige(el) {
    var k = titelTippKasten(), t = titelTippText(el);
    TITELTIPP.wartet = null;
    if (!k || !t || !document.contains(el)) return;
    // Im offenen Dialog liegt der Kasten im Dialog, sonst verdeckte ihn die oberste Ebene
    var wirt = el.closest('dialog[open]') || document.body;
    if (k.parentNode !== wirt) wirt.appendChild(k);
    k.textContent = t; k.hidden = false; k.style.left = '0px'; k.style.top = '0px';
    titelTippOrt(k, el.getBoundingClientRect());
    TITELTIPP.el = el;
    if (!titelTippIstName(el, t)) el.setAttribute('aria-describedby', ((el.getAttribute('aria-describedby') || '') + ' tipp-kasten').trim());
  }
  function titelTippAus() {
    var k = titelTippKasten(), el = TITELTIPP.el;
    clearTimeout(TITELTIPP.zeit);
    if (el) {
      var d = (el.getAttribute('aria-describedby') || '').split(' ').filter(function (x) { return x && x !== 'tipp-kasten'; }).join(' ');
      if (d) el.setAttribute('aria-describedby', d); else el.removeAttribute('aria-describedby');
    }
    TITELTIPP.el = null; TITELTIPP.wartet = null;
    if (k) { k.hidden = true; k.textContent = ''; if (k.parentNode !== document.body) document.body.appendChild(k); }
  }
  function titelTippPlane(el) {
    if (TITELTIPP.wartet === el || TITELTIPP.el === el) return;
    titelTippAus();
    TITELTIPP.wartet = el;
    TITELTIPP.zeit = setTimeout(function () { titelTippZeige(el); }, TITELTIPP_WARTE);
  }
  // Gekürzte Textzelle (… am Ende, style.css „Textzellen“): der volle Text als Hinweis; Vorleseprogramme lesen ihn ohnehin ganz
  function titelTippGekuerzt(td) {
    var zu = [td].concat(Array.prototype.slice.call(td.children)).some(function (e) { return e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).textOverflow === 'ellipsis'; });
    if (zu) { td.setAttribute('data-tip', td.innerText.replace(/\s+/g, ' ').trim()); td.setAttribute('data-tip-auto', ''); }
    else if (td.hasAttribute('data-tip-auto')) { td.removeAttribute('data-tip'); td.removeAttribute('data-tip-auto'); }
  }
  function titelTippZiel(ev) {
    var t = ev.target;
    if (!t || !t.closest || t.closest('.tipp, .tipp-text')) return null;
    var td = t.closest('table.tb td');
    if (td && !td.hasAttribute('title') && (!td.hasAttribute('data-tip') || td.hasAttribute('data-tip-auto'))) titelTippGekuerzt(td);
    var z = t.closest('[data-tip], [title]');
    if (z && z.hasAttribute('title')) titelTippUebernimmEins(z);
    return z && titelTippText(z) ? z : null;
  }

  // ---------- Ereignisse
  function titelTippZeigerAb(ev) { TITELTIPP.zeiger = ev.pointerType || 'mouse'; if (TITELTIPP.zeiger !== 'touch') titelTippAus(); }
  function titelTippZeigerAuf(ev) { var z = ev.pointerType === 'touch' ? null : titelTippZiel(ev); if (z) titelTippPlane(z); }
  function titelTippZeigerWeg(ev) {
    var z = TITELTIPP.el || TITELTIPP.wartet;
    if (z && z.contains(ev.target) && !(ev.relatedTarget && z.contains(ev.relatedTarget))) titelTippAus();
  }
  function titelTippFokus(ev) {
    var z = titelTippZiel(ev);
    if (z && ev.target.matches(':focus-visible') && !/^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName)) { titelTippAus(); titelTippZeige(z); }   // Tastatur: sofort
  }
  function titelTippTaste(ev) { if (ev.key === 'Escape') titelTippAus(); }
  // Finger: Tippen zeigt sofort, erneutes Tippen oder Tippen daneben schließt
  function titelTippTippen(ev) {
    if (TITELTIPP.zeiger !== 'touch') return;
    var z = titelTippZiel(ev), offen = TITELTIPP.el;
    titelTippAus();
    if (z && z !== offen) titelTippZeige(z);
  }
  function titelTippRollen() { if (TITELTIPP.el) titelTippAus(); }
  (function titelTippStart() {
    var d = document;
    d.addEventListener('pointerdown', titelTippZeigerAb);
    d.addEventListener('pointerover', titelTippZeigerAuf);
    d.addEventListener('pointerout', titelTippZeigerWeg);
    d.addEventListener('focusin', titelTippFokus);
    d.addEventListener('focusout', titelTippAus);
    d.addEventListener('keydown', titelTippTaste);
    d.addEventListener('click', titelTippTippen);
    d.addEventListener('input', titelTippAus);
    d.addEventListener('scroll', titelTippRollen, { capture: true, passive: true });
    new MutationObserver(titelTippUebernimm).observe(d.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['title'] });
    titelTippUebernimm();
  })();
