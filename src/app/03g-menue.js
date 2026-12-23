  /* Datei-Menü mit zweiter Ebene (Importieren, Exportieren), gleich aufgebaut wie im Prozesszeitentool (ENTSCHEIDUNGEN Nr. 66).
     Eine Gruppe klappt im Menü auf; es ist höchstens eine offen. Tasten: ↑ ↓ Pos1 Ende wandern, → öffnet, ← schließt, Esc schließt das Menü. */
  function menueGruppe(knopf, auf) {
    $$('[data-act="dd-gruppe"]', knopf.closest('.dd-menu')).forEach(function (b) {
      var offen = b === knopf && auf;
      b.setAttribute('aria-expanded', String(offen)); $('#' + b.getAttribute('aria-controls')).hidden = !offen;
    });
  }
  AKTIONEN['dd-gruppe'] = function (t) { menueGruppe(t, t.getAttribute('aria-expanded') !== 'true'); };
  function menueKnoepfe(dd) { return $$('.dd-menu button', dd).filter(function (b) { return !b.disabled && !b.closest('[hidden]'); }); }
  // ← in einer Gruppe führt auf ihren Kopf zurück und klappt sie zu
  function menueQuer(el, auf) {
    var inhalt = el.closest('.dd-gruppe'), kopf = inhalt ? $('[aria-controls="' + inhalt.id + '"]') : el;
    if (kopf.getAttribute('data-act') !== 'dd-gruppe' || (auf && inhalt)) return;
    menueGruppe(kopf, auf); kopf.focus();
  }
  function menueSchritt(dd, el, taste) {
    var b = menueKnoepfe(dd), i = b.indexOf(el), ziel = { ArrowDown: i + 1, ArrowUp: i < 0 ? b.length - 1 : i - 1, Home: 0, End: b.length - 1 }[taste];
    dd.open = true; b[(ziel + b.length) % b.length].focus();
  }
  function menueTaste(e) {
    var dd = e.target.closest ? e.target.closest('#dd-datei') : null;
    if (!dd || e.altKey || e.ctrlKey || e.metaKey) return;
    var imMenue = !!e.target.closest('.dd-menu');
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].indexOf(e.key) >= 0) menueSchritt(dd, e.target, e.key);
    else if (imMenue && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) menueQuer(e.target, e.key === 'ArrowRight');
    else if (e.key === 'Escape' && dd.open) { dd.open = false; $('summary', dd).focus(); }
    else return;
    e.preventDefault(); e.stopPropagation();
  }
  // beim Öffnen beginnt das Menü zugeklappt
  function menueEinrichten() {
    var dd = $('#dd-datei');
    dd.addEventListener('keydown', menueTaste);
    dd.addEventListener('toggle', function () { if (!dd.open) $$('[data-act="dd-gruppe"]', dd).forEach(function (b) { menueGruppe(b, false); }); });
  }
  menueEinrichten();
