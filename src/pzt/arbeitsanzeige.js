/* Anzeige längerer Arbeit (docs/OBERFLAECHE.md, Abschnitt Längere Arbeit). Vorlage liegt im Prozessplaner (src/arbeitsanzeige.js); Kalkulation
   und Leitstand führen unveränderte Kopien.
     PZARBEIT.an(text, abbrechen)   Vorgang beginnt; Ergebnis a mit a.stand('3 von 12'), a.text('…'), a.aus()
     PZARBEIT.mit(text, fn)         fn(a) liefert ein Versprechen; die Anzeige endet mit ihm, auch bei einem Fehler
     PZARBEIT.seite(text, fn)       Arbeit, die die Seite anhält: erst die Anzeige zeichnen, dann fn(); Ergebnis ist ein Versprechen
     PZARBEIT.laeuft()              Zahl der laufenden Vorgänge
   Sichtbar wird die Anzeige erst nach 0,3 s, damit kurze Vorgänge nicht aufblitzen. Verzögerung und Drehung sind CSS-Animationen auf opacity
   und transform: Sie laufen auch weiter, während die Seite selbst rechnet. Gezeigt wird der jüngste Vorgang; ist sein Fortschritt nicht bekannt,
   steht ab 3 s die verstrichene Zeit. */
(function (root) {
  'use strict';
  var AB = 300, UHR_AB = 3000, L = [], el = null, ansage = 0, uhr = 0;
  var CSS = '.arbeit{position:fixed;top:var(--arbeit-oben,104px);right:16px;z-index:2000;max-width:calc(100vw - 32px);display:flex;align-items:center;gap:10px;box-sizing:border-box;padding:8px 12px;' +
    'background:#FFFFFF;color:#1B1F24;border:1px solid #7F87A6;border-left:5px solid #F29400;border-radius:6px;font-size:14px;line-height:1.4;box-shadow:0 4px 14px rgba(27,31,36,.18);' +
    'opacity:0;pointer-events:none;animation:arbeit-ein .15s linear .3s forwards}' +
    '.arbeit[hidden]{display:none}.arbeit-kreis{flex:0 0 16px;width:16px;height:16px;box-sizing:border-box;border:3px solid #E1E5F4;border-top-color:#27348A;border-radius:50%;animation:arbeit-dreh .8s linear infinite}' +
    '.arbeit-stand{font-variant-numeric:tabular-nums;white-space:nowrap}' +
    '.arbeit button{visibility:hidden;pointer-events:auto;height:32px;padding:0 12px;border:1px solid #27348A;border-radius:6px;background:#FFFFFF;color:#27348A;font:inherit;cursor:pointer;animation:arbeit-knopf 0s linear .3s forwards}' +
    '.arbeit button:focus-visible{outline:2px solid #27348A;outline-offset:2px}' +
    '.arbeit-ansage{position:absolute;top:0;left:0;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}' +
    '@keyframes arbeit-ein{to{opacity:1}}@keyframes arbeit-knopf{to{visibility:visible}}@keyframes arbeit-dreh{to{transform:rotate(360deg)}}@keyframes arbeit-puls{50%{opacity:.25}}' +
    '@media (prefers-reduced-motion:reduce){.arbeit{animation-duration:.01ms!important;animation-delay:.3s!important}.arbeit button{animation-delay:.3s!important}' +
    '.arbeit .arbeit-kreis{animation:arbeit-puls 2.4s linear infinite!important}}@media print{.arbeit{display:none}}';

  function teil(name, klasse) { var e = document.createElement(name); e.className = klasse; return e; }
  function baue() {
    var stil = document.createElement('style'); stil.textContent = CSS; document.head.appendChild(stil);
    var huelle = teil('div', 'arbeit-huelle'), kasten = teil('div', 'arbeit'), kreis = teil('span', 'arbeit-kreis'), text = teil('span', 'arbeit-text'), stand = teil('span', 'arbeit-stand'),
      knopf = teil('button', ''), sr = teil('div', 'arbeit-ansage');
    [kreis, text, stand].forEach(function (e) { e.setAttribute('aria-hidden', 'true'); });
    knopf.type = 'button'; knopf.textContent = 'Abbrechen'; sr.setAttribute('role', 'status'); kasten.hidden = true;
    knopf.addEventListener('click', function () { var a = L[L.length - 1]; if (a && a.abbrechen) a.abbrechen(); });
    [kreis, text, stand, knopf].forEach(function (e) { kasten.appendChild(e); }); huelle.appendChild(kasten); huelle.appendChild(sr);
    return { huelle: huelle, kasten: kasten, text: text, stand: stand, knopf: knopf, sr: sr };
  }
  // Ein modaler Dialog verdeckt alles außerhalb: Die Anzeige steht dann in ihm
  function wirt() { var d = document.querySelectorAll('dialog[open]'); return d.length ? d[d.length - 1] : document.body; }
  function einhaengen() { var w = wirt(); if (el.huelle.parentNode !== w || !el.huelle.isConnected) w.appendChild(el.huelle); }
  function zeit(ms) { var s = Math.floor(ms / 1000), r = s % 60; return Math.floor(s / 60) + ':' + (r < 10 ? '0' : '') + r; }
  function standText(a) { var ms = Date.now() - a.seit; return a.fortschritt || (ms >= UHR_AB ? zeit(ms) : ''); }
  function schreibe(a) {
    if (el.text.textContent !== a.titel) el.text.textContent = a.titel;
    var s = standText(a); if (el.stand.textContent !== s) el.stand.textContent = s;
  }
  // Vorleseprogramme melden den Text einmal, nicht jeden Fortschritt
  function sage(a) { if (a.gesagt || L[L.length - 1] !== a) return; a.gesagt = true; el.sr.textContent = a.titel; }
  function zeichne() {
    if (!el) el = baue();
    var a = L[L.length - 1]; clearTimeout(ansage);
    if (!a) { clearInterval(uhr); uhr = 0; el.kasten.hidden = true; el.sr.textContent = ''; return; }
    einhaengen(); schreibe(a); el.knopf.hidden = !a.abbrechen; el.kasten.hidden = false;
    ansage = setTimeout(function () { sage(a); }, AB);
    if (!uhr) uhr = setInterval(function () { var x = L[L.length - 1]; if (x) { einhaengen(); schreibe(x); } }, 500);
  }
  function an(text, abbrechen) {
    var a = { titel: text, fortschritt: '', abbrechen: abbrechen || null, seit: Date.now(), gesagt: false };
    a.stand = function (t) { a.fortschritt = t || ''; if (L[L.length - 1] === a) schreibe(a); };
    a.text = function (t) { a.titel = t; if (L[L.length - 1] === a) schreibe(a); };
    a.aus = function () { var i = L.indexOf(a); if (i < 0) return; L.splice(i, 1); zeichne(); };
    L.push(a); zeichne(); return a;
  }
  function mit(text, fn, abbrechen) {
    var a = an(text, abbrechen), p;
    try { p = Promise.resolve(fn(a)); } catch (e) { p = Promise.reject(e); }
    return p.then(function (r) { a.aus(); return r; }, function (e) { a.aus(); throw e; });
  }
  // Zwei Bilder abwarten; in einem verdeckten Fenster zeichnet der Browser nicht, dort zählt die Zeit
  function nachBild(fn) {
    var fertig = false, los = function () { if (!fertig) { fertig = true; setTimeout(fn, 0); } };
    setTimeout(los, 120); requestAnimationFrame(function () { requestAnimationFrame(los); });
  }
  function rechne(fn, gut, fehler) { try { gut(fn()); } catch (e) { fehler(e); } }
  function nachBildern(fn) { return new Promise(function (gut, fehler) { nachBild(function () { rechne(fn, gut, fehler); }); }); }
  function seite(text, fn) { return mit(text, function () { return nachBildern(fn); }); }

  root.PZARBEIT = { an: an, mit: mit, seite: seite, laeuft: function () { return L.length; } };
})(window);
