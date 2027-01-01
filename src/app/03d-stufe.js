  /* Umfang der Ansicht (U11, ENTSCHEIDUNGEN Nr. 38): „Einfach“ (intern light) blendet Sonderfunktionen aus, „Alles“ (intern voll) zeigt alles. Die Wahl gilt je Browser
   * (localStorage), neue Nutzer starten in Light. Ausgeblendet heißt nicht gelöscht: Nutzt die Kalkulation eine Funktion schon, bleibt
   * sie sichtbar und trägt die Marke „in Light ausgeblendet, hier genutzt“. Rechnung, Prüfungen und Arbeitsliste sind gleich. */
  var STUFE_KEY = 'kalk-stufe';
  S.stufe = 'light';
  try { if (localStorage.getItem(STUFE_KEY) === 'voll') S.stufe = 'voll'; } catch (e) { /* */ }
  function istLight() { return S.stufe === 'light'; }
  function hatWert(v) {
    if (v === undefined || v === null || v === '') return false;
    if (Array.isArray(v)) return v.length > 0;
    if (typeof v === 'object') return Object.keys(v).length > 0;
    return true;
  }
  // Funktion → genutzt in der Akte P
  var LIGHT = {
    schicht: function (P) {
      // nötig, solange eine Funktion des eigenen Personals nicht aus der Übergabe kommt (Grobkalkulation) oder keine Funktion da ist
      var e = (P.personal || []).filter(function (f) { return f.herkunft !== 'fremd'; });
      return !e.length || e.some(function (f) { return !hatWert(f.fteBrutto) || !hatWert(f.schichtzuschlag); });
    },
    sopro: function (P) { return (P.positionen || []).some(function (x) { return x.block === 'sopro'; }); },
    varianten: function (P) { return hatWert(P.varianten); },
    kundenformat: function (P) { var k = P.kundenformat || {}; return Object.keys(k).some(function (x) { return hatWert(k[x]); }); },
    ereignisse: function (P) { var r = P.risiko || {}; return hatWert(r.ereignisse) || hatWert(r.korrelationen); },
    satzJahre: function (P) {
      var s = P.saetze || {};
      return Object.keys(s).some(function (b) { return Object.keys(s[b] || {}).some(function (f) { return s[b][f] !== null && typeof s[b][f] === 'object'; }); });
    },
    satzPosition: function (P) { return ['personal', 'overhead', 'capex', 'positionen'].some(function (l) { return (P[l] || []).some(function (x) { return hatWert(x.saetze); }); }); },
    option: function (P) { return hatWert((P.zeitraum || {}).optionBis); },
    baender: function (P) { return (P.preise || []).some(function (p) { return hatWert(p.baender); }); },
    abrechnung: function (P) { return (P.personal || []).some(function (f) { return hatWert(f.abrechnung); }); },
    massnahmen: function (P) { return hatWert(P.massnahmen); },
    staffel: function (P) { return (P.preise || []).some(function (p) { return hatWert(p.staffel); }); },
    lose: function (P) {
      return hatWert(P.lose) || ['personal', 'overhead', 'capex', 'positionen', 'preise'].some(function (l) { return (P[l] || []).some(function (x) { return hatWert(x.los); }); });
    },
    saison: function (P) { return (P.preise || []).some(function (p) { return Array.isArray(p.saison); }) || hatWert(P.spitze); }
  };
  // Schritte, die Light ausblendet (mit der Funktion, die sie trägt)
  var LIGHT_SCHRITTE = { schicht: 'schicht', sopro: 'sopro', varianten: 'varianten', massnahmen: 'massnahmen' };
  function genutzt(k) { return !!S.P && !!LIGHT[k] && LIGHT[k](S.P); }
  function zeige(k) { return !istLight() || genutzt(k); }
  function lightMarke(k) {
    return istLight() && genutzt(k) ? ' <span class="chip lm" title="Diese Funktion blendet „Einfach“ aus; die Kalkulation nutzt sie, deshalb bleibt sie sichtbar">in „Einfach“ ausgeblendet, hier genutzt</span>' : '';
  }
  function schrittSichtbar(id) {
    var k = LIGHT_SCHRITTE[id];
    if (!k || zeige(k)) return true;
    return S.view === id || (S.pruef || []).some(function (c) { return c.reg === id && (c.ampel === 'rot' || c.ampel === 'gelb'); });
  }
  // Hinweis oben in einem Schritt, den Light ausblendet (Aufruf über Suche oder Adresse); genutzt: Marke statt Hinweis
  function lightBanner(id) {
    var k = LIGHT_SCHRITTE[id];
    if (!k || !istLight()) return '';
    if (genutzt(k)) return '<p class="lb">' + lightMarke(k) + '</p>';
    return '<div class="lb" role="note">Dieser Schritt ist in „Einfach“ ausgeblendet. <button type="button" class="btn klein" data-act="stufe" data-s="voll">Alles anzeigen</button></div>';
  }
  function zeichneStufe() {
    $$('#stufe button').forEach(function (b) { var an = b.getAttribute('data-s') === S.stufe; b.classList.toggle('on', an); b.setAttribute('aria-pressed', String(an)); });
  }
  // Umschalten ist kein Schritt im Verlauf (die Akte ändert sich nicht)
  AKTIONEN.stufe = function (t) {
    var s = t.getAttribute('data-s') === 'voll' ? 'voll' : 'light';
    if (s === S.stufe) return;
    S.stufe = s;
    try { localStorage.setItem(STUFE_KEY, s); } catch (e) { /* */ }
    melde(s === 'voll' ? 'Alles: alle Funktionen sichtbar' : 'Einfach: Sonderfunktionen ausgeblendet, genutzte bleiben sichtbar');
    zeichne();
  };
