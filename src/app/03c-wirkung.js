  // ───── Wirkung am Zahlenfeld (U3, ENTSCHEIDUNGEN Nr. 36) ─────
  // Beim Fokus: was ein Schritt nach oben bewirkt (+1 % des Werts, bei Prozentfeldern +1 Prozentpunkt, bei ganzen Zahlen +1).
  // Beim Tippen: Vorschau des eingegebenen Werts vor dem Bestätigen (Enter oder Verlassen übernimmt, Esc verwirft).
  // Beides rechnet die Kalkulation auf einer Kopie ganz durch (rund 1 ms) und vergleicht Angebot, EBITA, Marge und Freigabestufe.
  var wkTip = document.createElement('div'), wkFeld = null, wkTimer = null;
  wkTip.id = 'wk-tip'; wkTip.className = 'wk-tip'; wkTip.hidden = true; wkTip.setAttribute('role', 'status'); wkTip.setAttribute('aria-live', 'polite');
  document.body.appendChild(wkTip);

  // Wirkung eines Werts im Feld gegenüber dem Arbeitsstand; null, wenn nicht rechenbar
  function wirkungVon(el, wert) {
    if (!ok()) return null;
    var Q = kopie(S.P), R2;
    try { setzeFeld(Q, el, wert); R2 = K.rechne(Q); } catch (e) { return null; }
    if (!R2 || R2.gesperrt) return { gesperrt: (R2 && R2.fehler && R2.fehler[0]) || 'Rechnung gesperrt' };
    var A = S.R, U = A.ueberleitung, U2 = R2.ueberleitung;
    return { angebot: R2.laufzeitumsatz.angebot - A.laufzeitumsatz.angebot, ebita: U2.ebita - U.ebita, marge: U2.marge - U.marge,
      freigabe: U2.freigabe.stufe !== U.freigabe.stufe ? U2.freigabe.stufe : null };
  }
  function schrittVon(el, v) {
    var t = el.getAttribute('data-t');
    if (!istZahl(v)) return null;
    if (t === 'pct') return { wert: Math.round((v + 0.01) * 1e10) / 1e10, text: '+1 Pp.' };
    if (t === 'ganz') return { wert: v + 1, text: '+1' };
    return v ? { wert: v * 1.01, text: '+1 %' } : null;
  }
  function wirkungText(w) {
    if (!w) return '';
    if (w.gesperrt) return '<span class="wk-x">' + esc(w.gesperrt) + '</span>';
    if (Math.abs(w.angebot) < 0.5 && Math.abs(w.ebita) < 0.5 && Math.abs(w.marge) < 0.000005 && !w.freigabe) return 'keine Wirkung auf Angebot und Marge';
    return 'Angebot <b>' + euroVz(w.angebot) + '</b> · EBITA <b>' + euroVz(w.ebita) + '</b> · Marge <b>' + ppVz(w.marge) + '</b>' +
      (w.freigabe ? ' · Freigabe: <b>' + esc(FREIGABE[w.freigabe] || w.freigabe) + '</b>' : '');
  }
  // Mengen: Bei kalkulierten Preisen sinkt mit der Menge der Preis, das Angebot ändert sich daher kaum (Nr. 98)
  function mengenZusatz(el) {
    var m = /^preise\.(\d+)\.mengen\b/.exec(el.getAttribute('data-p') || ''), p = m && (S.P.preise || [])[+m[1]], kt = p && ktVon(p.id);
    return kt && kt.quelle === 'kalkulation' ? ' <span class="wk-h">Preis neu kalkuliert: gleiche Kosten auf mehr oder weniger Menge</span>' : '';
  }
  function platziere(el) {
    var b = el.getBoundingClientRect();
    wkTip.hidden = false;
    var h = wkTip.offsetHeight, w = wkTip.offsetWidth;
    wkTip.style.left = Math.max(4, Math.min(b.left, window.innerWidth - w - 4)) + 'px';
    wkTip.style.top = (b.top - h - 4 < 4 ? b.bottom + 34 : b.top - h - 4) + 'px';
  }
  // Fokus: Wirkung eines Schritts
  function zeigeSchritt(el) {
    // leeres Feld (z. B. „wie Vorjahr“): vom geltenden Wert aus, den der Platzhalter zeigt
    var v = hole(S.P, el.getAttribute('data-p'));
    if (!istZahl(v) && el.placeholder) { var r = liesEingabe(el, el.placeholder); if (!r.fehler && istZahl(r.wert)) v = r.wert; }
    var s = schrittVon(el, v);
    var w = s && wirkungVon(el, s.wert);
    if (!w) { verbergeWirkung(); return; }
    wkFeld = el; wkTip.classList.remove('vorschau');
    wkTip.innerHTML = '<span class="wk-k">' + s.text + ' →</span> ' + wirkungText(w) + mengenZusatz(el);
    platziere(el);
  }
  // Tippen: Vorschau des eingegebenen Werts
  function zeigeVorschau(el) {
    if (el.value === el.defaultValue) { zeigeSchritt(el); return; }
    var r = liesEingabe(el, el.value);
    wkFeld = el; wkTip.classList.add('vorschau');
    if (r.fehler) wkTip.innerHTML = '<span class="wk-x">' + esc(r.fehler) + '</span>';
    else {
      var w = wirkungVon(el, r.wert);
      if (!w) { verbergeWirkung(); return; }
      wkTip.innerHTML = '<span class="wk-k">Vorschau</span> ' + wirkungText(w) + mengenZusatz(el) + ' <span class="wk-h">Enter übernimmt · Esc verwirft</span>';
    }
    platziere(el);
  }
  function verbergeWirkung() { wkTip.hidden = true; wkFeld = null; clearTimeout(wkTimer); }
  document.addEventListener('focusin', function (e) { if (istZahlFeld(e.target) && S.P) zeigeSchritt(e.target); else if (e.target !== wkFeld) verbergeWirkung(); });
  document.addEventListener('focusout', function (e) { if (e.target === wkFeld) verbergeWirkung(); });
  document.addEventListener('input', function (e) {
    var el = e.target; if (!istZahlFeld(el) || !S.P) return;
    clearTimeout(wkTimer); wkTimer = setTimeout(function () { if (document.activeElement === el) zeigeVorschau(el); }, 120);
  });
  document.addEventListener('keydown', function (e) {
    var el = e.target;
    if (e.key === 'Escape' && istZahlFeld(el) && el.value !== el.defaultValue) { e.preventDefault(); el.value = el.defaultValue; zeigeSchritt(el); }
  });
  $('#main').addEventListener('scroll', function () { if (wkFeld) platziere(wkFeld); }, { passive: true });
  window.addEventListener('resize', verbergeWirkung);
