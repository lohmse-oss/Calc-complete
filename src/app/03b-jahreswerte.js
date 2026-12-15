  // ───── Jahreswerte und Tabellen schneller füllen (U6, ENTSCHEIDUNGEN Nr. 36) ─────
  // Eine Reihe sind die Zahlenfelder einer Verlaufszeile (.verlauf) oder einer Tabellenzeile. Drei Hilfen, jede ein Rückgängig-Schritt:
  //   Nach rechts ausfüllen (Strg+R): In Verlaufszeilen („leer = wie Vorjahr“) werden die späteren Jahre geleert und folgen dem Wert;
  //     sonst (Sätze je Jahr, Verteilung) bekommen sie denselben Wert.
  //   Fortschreiben: spätere Jahre = Wert × (1 + Steigerung)^Jahre, gerundet auf die Stellen des Felds.
  //   Einfügen eines Bereichs aus Excel (Tabulator und Zeilenumbruch) ab dem Feld: Spalten nach rechts, Zeilen in die folgenden Reihen.
  var ZAHL_TYPEN = { zahl: 1, pct: 1, euro: 1, ganz: 1 };
  function istZahlFeld(el) { return !!el && el.tagName === 'INPUT' && el.type === 'text' && el.hasAttribute('data-p') && !el.disabled && !!ZAHL_TYPEN[el.getAttribute('data-t')] && !!el.closest('#main'); }
  function reiheVon(el) { return el.closest('.verlauf') || el.closest('tr'); }
  function felderDer(reihe) { return reihe ? $$('input', reihe).filter(istZahlFeld) : []; }
  // Reihen ab der Reihe des Felds: Verlaufszeilen der Ansicht bzw. Zeilen derselben Tabelle, nur mit Zahlenfeldern
  function reihenAb(el) {
    var r = reiheVon(el); if (!r) return [];
    var alle = r.classList.contains('verlauf') ? $$('#main .verlauf') : Array.prototype.slice.call(r.parentNode.children);
    return alle.slice(alle.indexOf(r)).filter(function (x) { return felderDer(x).length; });
  }
  function feldName(el) { return (el.getAttribute('aria-label') || '').replace(/\s+\d{4}$/, '').trim() || 'Feld'; }
  function jahrVon(el) { var m = /(\d{4})$/.exec(el.getAttribute('aria-label') || ''); return m ? m[1] : ''; }
  // Mehrere Felder in einem Schritt setzen; [{ el, wert }]
  function setzeFelder(liste, text) {
    liste = liste.filter(function (x) { return x.el.getAttribute('data-p'); });
    if (!liste.length) return;
    aendere(function (P) { liste.forEach(function (x) { setzeFeld(P, x.el, x.wert); }); }, text);
  }
  // geltender Wert eines Felds: Eingabe, sonst der angezeigte Vorgabewert
  function wertDes(el) {
    var r = liesEingabe(el);
    if (r.fehler) return r;
    if (r.wert === undefined && el.placeholder && /\d/.test(el.placeholder)) { var q = liesEingabe(el, el.placeholder); if (!q.fehler) return { wert: q.wert, vorgabe: true }; }
    return r;
  }

  function fuelleRechts(el) {
    if (!istZahlFeld(el)) return;
    var fs = felderDer(reiheVon(el)), i = fs.indexOf(el), rest = fs.slice(i + 1);
    if (!rest.length) { melde('Kein Feld rechts davon'); return; }
    var r = liesEingabe(el);
    if (r.fehler) { el.classList.add('fehl'); melde(r.fehler); return; }
    var verlauf = !!el.closest('.verlauf'), liste = [{ el: el, wert: r.wert }];
    rest.forEach(function (x) { liste.push({ el: x, wert: verlauf ? undefined : r.wert }); });
    var bis = jahrVon(fs[fs.length - 1]);
    setzeFelder(liste, feldName(el) + (jahrVon(el) && bis ? ' ' + jahrVon(el) + '–' + bis : '') + ': nach rechts ausgefüllt (' + wertText(el, r.wert) + ')');
  }

  // Strg+D (wie Excel): geltender Wert der Zelle darüber in diese Zelle (Tabellen, Jahresraster)
  function fuelleUnten(el) {
    var td = el.closest('td'), tr = el.closest('tr'), sp = Array.prototype.indexOf.call(tr.children, td), vor = tr.previousElementSibling;
    var o = vor && vor.children[sp] ? vor.children[sp].querySelector('input') : null;
    if (!o || !istZahlFeld(o)) { melde('Keine Zelle darüber'); return; }
    var r = wertDes(o);
    if (r.fehler || r.wert === undefined) { melde('Die Zelle darüber hat keinen Wert'); return; }
    setzeFelder([{ el: el, wert: r.wert }], feldName(el) + (jahrVon(el) ? ' ' + jahrVon(el) : '') + ': Wert von oben (' + wertText(el, r.wert) + ')');
  }
  function schreibeFort(el, g) {
    if (!istZahlFeld(el) || !istZahl(g)) return;
    var fs = felderDer(reiheVon(el)), i = fs.indexOf(el), rest = fs.slice(i + 1);
    if (!rest.length) { melde('Kein Feld rechts davon'); return; }
    var r = wertDes(el);
    if (r.fehler) { el.classList.add('fehl'); melde(r.fehler); return; }
    if (!istZahl(r.wert)) { melde('Zum Fortschreiben braucht das Feld einen Wert'); return; }
    var t = el.getAttribute('data-t'), dz = el.hasAttribute('data-dez') ? +el.getAttribute('data-dez') : 2;
    var rund = t === 'ganz' ? function (v) { return Math.round(v); } : t === 'pct' ? function (v) { return Math.round(v * 1e4) / 1e4; } : function (v) { var f = Math.pow(10, dz); return Math.round(v * f) / f; };
    var liste = [{ el: el, wert: r.wert }], fehler = null;
    rest.forEach(function (x, k) {
      var v = rund(r.wert * Math.pow(1 + g, k + 1)), d = SC.feldAn ? SC.feldAn(x.getAttribute('data-p')) : null;
      if (d && ((d.min !== undefined && v < d.min) || (d.max !== undefined && v > d.max))) fehler = fehler || feldName(x) + ' ' + jahrVon(x) + ': ' + wertText(x, v) + ' liegt außerhalb des zulässigen Bereichs';
      liste.push({ el: x, wert: v });
    });
    if (fehler) { melde(fehler); return; }
    setzeFelder(liste, feldName(el) + ': ab ' + (jahrVon(el) || 'hier') + ' fortgeschrieben mit ' + zahl(g * 100, 2).replace(/,00$/, '') + ' %/Jahr');
  }

  // Einfügen eines Bereichs: nur wenn die Zwischenablage mehrere Zellen hält; ein einzelner Wert bleibt das normale Einfügen
  function fuegeEin(el, text) {
    var zeilen = String(text).replace(/\r/g, '').replace(/\n+$/, '').split('\n').map(function (z) { return z.split('\t'); });
    var reihen = reihenAb(el), spalte = felderDer(reiheVon(el)).indexOf(el), liste = [], ueber = 0, fehler = [];
    zeilen.forEach(function (z, ri) {
      var fs = reihen[ri] ? felderDer(reihen[ri]) : [];
      z.forEach(function (zelle, ci) {
        var x = fs[spalte + ci];
        if (!x) { if (zelle.trim() !== '') ueber++; return; }
        var r = liesEingabe(x, zelle.trim());
        if (r.fehler) fehler.push((zeilen.length > 1 ? 'Zeile ' + (ri + 1) + ', ' : '') + 'Spalte ' + (ci + 1) + ': ' + r.fehler);
        else liste.push({ el: x, wert: r.wert });
      });
    });
    if (fehler.length) { melde('Nicht eingefügt. ' + fehler[0] + (fehler.length > 1 ? ' (und ' + (fehler.length - 1) + ' weitere)' : '')); return; }
    if (!liste.length) { melde('Kein passendes Feld für den eingefügten Bereich'); return; }
    setzeFelder(liste, liste.length + ' Werte eingefügt ab ' + feldName(el) + (jahrVon(el) ? ' ' + jahrVon(el) : ''));
    if (ueber) melde(liste.length + ' Werte eingefügt, ' + ueber + ' außerhalb der Tabelle nicht übernommen');
  }
  document.addEventListener('paste', function (e) {
    var el = e.target; if (!istZahlFeld(el) || !S.P) return;
    var t = e.clipboardData ? e.clipboardData.getData('text/plain') : '';
    if (!/[\t\n]/.test(String(t).replace(/[\r\n]+$/, ''))) return;
    e.preventDefault(); fuegeEin(el, t);
  });

  // Werkzeugleiste am Feld: erscheint unter einem Zahlenfeld, rechts von dem noch Felder der Reihe liegen
  var jwLeiste = document.createElement('div'), jwFeld = null;
  jwLeiste.id = 'jw-tools'; jwLeiste.className = 'jw-tools'; jwLeiste.hidden = true; jwLeiste.setAttribute('role', 'toolbar'); jwLeiste.setAttribute('aria-label', 'Werte der Reihe');
  document.body.appendChild(jwLeiste);
  function zeigeLeiste(el) {
    var fs = felderDer(reiheVon(el)), jahre = !!el.getAttribute('data-vl');
    if (fs.length < 2 || fs.indexOf(el) === fs.length - 1) { jwLeiste.hidden = true; jwFeld = null; return; }
    jwFeld = el;
    jwLeiste.innerHTML = '<button type="button" data-jw="rechts" title="Wert in alle Felder rechts davon übernehmen (Strg+R)">→ ausfüllen</button>' +
      (jahre ? '<button type="button" data-jw="steig" title="Spätere Jahre mit einer jährlichen Steigerung fortschreiben">↗ fortschreiben</button>' +
        '<span class="jw-steig" hidden><input type="text" inputmode="decimal" aria-label="Steigerung in % je Jahr" placeholder="% p. a." autocomplete="off"><button type="button" data-jw="steig-ok">OK</button></span>' : '') +
      '<span class="jw-hint">Excel-Bereich: Strg+V</span>';
    var b = el.getBoundingClientRect();
    jwLeiste.hidden = false;
    jwLeiste.style.left = Math.max(4, Math.min(b.left, window.innerWidth - jwLeiste.offsetWidth - 4)) + 'px';
    jwLeiste.style.top = (b.bottom + 4 + jwLeiste.offsetHeight > window.innerHeight ? b.top - jwLeiste.offsetHeight - 4 : b.bottom + 4) + 'px';
  }
  function verbergeLeiste() { jwLeiste.hidden = true; jwFeld = null; }
  // U20 (ENTSCHEIDUNGEN Nr. 39): Beim Fokus erscheint nur das Zeichen ⋯ links im Feld (Zahlen stehen rechtsbündig); Klick oder Alt+↓
  // öffnet die Leiste. Strg+R und Strg+V wirken weiter direkt. Nichts verdeckt die Zeile darunter.
  var jwMehr = document.createElement('button'), jwMehrFeld = null;
  jwMehr.type = 'button'; jwMehr.id = 'jw-mehr'; jwMehr.className = 'jw-mehr'; jwMehr.hidden = true; jwMehr.tabIndex = -1; jwMehr.textContent = '⋯';
  jwMehr.setAttribute('aria-label', 'Werte der Reihe: ausfüllen, fortschreiben, einfügen (Alt+Pfeil nach unten)');
  jwMehr.title = 'Werte der Reihe: → ausfüllen (Strg+R), ↗ fortschreiben, Excel-Bereich einfügen (Strg+V). Alt+↓ öffnet die Leiste';
  document.body.appendChild(jwMehr);
  function mehrMoeglich(el) { var fs = felderDer(reiheVon(el)); return fs.length >= 2 && fs.indexOf(el) < fs.length - 1; }
  function platziereMehr() {
    if (!jwMehrFeld || !document.contains(jwMehrFeld)) { jwMehr.hidden = true; return; }
    var b = jwMehrFeld.getBoundingClientRect(), m = $('#main').getBoundingClientRect();
    if (b.bottom < m.top || b.top > m.bottom) { jwMehr.hidden = true; return; }
    jwMehr.hidden = false;
    jwMehr.style.left = (b.left + 3) + 'px'; jwMehr.style.top = (b.top + (b.height - 18) / 2) + 'px';
  }
  function zeigeMehr(el) { jwMehrFeld = el; platziereMehr(); }
  function verbergeMehr() { jwMehr.hidden = true; jwMehrFeld = null; }
  jwMehr.addEventListener('mousedown', function (e) { e.preventDefault(); });
  jwMehr.addEventListener('click', function () { var el = jwMehrFeld; if (!el) return; if (jwLeiste.hidden) zeigeLeiste(el); else verbergeLeiste(); el.focus(); });
  document.addEventListener('focusin', function (e) {
    if (jwLeiste.contains(e.target)) return;
    if (istZahlFeld(e.target) && mehrMoeglich(e.target)) { if (jwFeld !== e.target) verbergeLeiste(); zeigeMehr(e.target); }
    else { verbergeLeiste(); verbergeMehr(); }
  });
  document.addEventListener('focusout', function (e) { if ((e.target === jwFeld || e.target === jwMehrFeld) && !e.relatedTarget) { verbergeLeiste(); verbergeMehr(); } });
  // Klick auf einen Knopf lässt den Fokus im Feld (die Eingabe ist dann noch nicht übernommen und zählt mit)
  jwLeiste.addEventListener('mousedown', function (e) { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
  jwLeiste.addEventListener('click', function (e) {
    var b = e.target.closest('[data-jw]'), el = jwFeld; if (!b || !el) return;
    var w = b.getAttribute('data-jw');
    if (w === 'rechts') fuelleRechts(el);
    else if (w === 'steig') { var s = $('.jw-steig', jwLeiste); s.hidden = false; $('input', s).focus(); }
    else if (w === 'steig-ok') steigUebernehmen();
  });
  function steigUebernehmen() {
    var el = jwFeld, i = $('.jw-steig input', jwLeiste), g = liesZahl(i.value);
    if (!el) return;
    if (!istZahl(g)) { melde('Steigerung in % je Jahr eingeben, z. B. 2,5'); i.focus(); return; }
    schreibeFort(el, g / 100); el.focus();
  }
  jwLeiste.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); steigUebernehmen(); }
    if (e.key === 'Escape' && jwFeld) { e.preventDefault(); e.stopPropagation(); jwFeld.focus(); }
  });
  jwLeiste.addEventListener('focusout', function (e) { if (!jwLeiste.contains(e.relatedTarget) && e.relatedTarget !== jwFeld) verbergeLeiste(); });
  document.addEventListener('keydown', function (e) {
    var el = e.target;
    if (!istZahlFeld(el)) return;
    // Strg+R füllt nach rechts (wie Excel); Alt+↓ führt in die Werkzeugleiste
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'r') { e.preventDefault(); fuelleRechts(el); }
    else if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'd' && el.closest('tbody')) { e.preventDefault(); fuelleUnten(el); }
    else if (e.altKey && e.key === 'ArrowDown' && mehrMoeglich(el)) { e.preventDefault(); if (jwLeiste.hidden || jwFeld !== el) zeigeLeiste(el); var b = $('button', jwLeiste); if (b) b.focus(); }
  }, true);
  $('#main').addEventListener('scroll', function () { verbergeLeiste(); platziereMehr(); }, { passive: true });
  window.addEventListener('resize', platziereMehr);
  window.addEventListener('resize', verbergeLeiste);
