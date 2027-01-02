/* Werkzeugleiste der Logistik-Suite: derselbe schmale Streifen ganz oben in allen fünf Werkzeugen. Links steht das Projekt (Projekt ·
 * Kunde · Standort), rechts stehen die Werkzeuge; das offene ist markiert. Ein Klick holt das Werkzeug nach vorn oder öffnet es in einem
 * neuen Tab. Ein schon offenes Werkzeug wird nie neu geladen, ungesicherte Eingaben bleiben also stehen.
 *
 * Wo liegt das andere Werkzeug? Jedes merkt sich beim Start seine eigene Adresse im Browser (ORTE). Ist ein Werkzeug dort noch nicht
 * bekannt, gilt sein üblicher Dateiname im selben Ordner (datei). Meldet sich das geöffnete Werkzeug nicht, sagt die Leiste es beim
 * Zurückkehren und vergisst die gemerkte Adresse.
 * Ist es schon offen? Die Werkzeuge rufen sich über einen BroadcastChannel. Nach vorn holen lässt sich nur ein Tab derselben Gruppe (aus
 * der Leiste geöffnet); liegt das Werkzeug in einem fremden Tab, nennt es ein Hinweis statt eines zweiten Fensters.
 *
 * Dieselbe Datei liegt in fünf Repositorys und bleibt gleich: Prozessplaner src/suite.js (Vorlage), Calc-complete src/pzt/suite.js,
 * Lagerplaner src/js/00h-suite.js, Leitstand src/js/05-suite.js, PCF (in der HTML-Datei). Die Gestaltung steht in jedem Stylesheet
 * zwischen SUITE-ANFANG und SUITE-ENDE (Vorlage: src/v3/style.css). Verteilen: node tools/suite.js --schreiben <Ordner> …
 *
 * start({ ich, vor, leer, projektTipp, beimProjekt, feld })   baut die Leiste; vor = Element, vor dem sie steht; feld = eigenes Element statt des
 *                                                       Projektknopfs (Lagerplaner: Eingabefelder), leer = Text ohne Projekt
 * projekt({ name, kunde, standort })                    zeigt das Projekt; oeffne(id) öffnet ein Werkzeug; knopfText(id) „Lagerplaner öffnen“
 * Jedes Element mit data-suite="<id>" öffnet das Werkzeug beim Klick.
 */
var SUITE = (function (root) {
  'use strict';
  var WERKZEUGE = [
    { id: 'leitstand', name: 'Leitstand', kurz: 'LS', datei: 'Leitstand.html', zweck: 'Vorgaben, Abgleich und Bericht zum Angebot' },
    { id: 'lagerplaner', name: 'Lagerplaner', kurz: 'LP', datei: 'Lagerplaner.html', zweck: 'Lager auslegen, Layout und Investition' },
    { id: 'prozesszeiten', name: 'Prozesszeitentool', kurz: 'PZT', datei: 'prozesszeitentool.html', zweck: 'Prozesse, Zeiten und Personalbedarf' },
    { id: 'kalkulation', name: 'Kalkulation', kurz: 'Kalk', datei: 'kalkulationstool.html', zweck: 'Kosten, Preise und Angebot' },
    { id: 'pcf', name: 'PCF', kurz: 'PCF', datei: 'PCF_2026.11_Process_Framework.html', zweck: 'Prozesskatalog zum Nachschlagen' }
  ];
  var ORTE = 'logistik-suite.orte', KANAL = 'logistik-suite', ANTWORT_MS = 150, LADEN_MS = 2500;
  var ICH = '', GRUPPE = '', BOX = null, KNOPF = null, LEER = 'Neues Projekt', KANAL_OFFEN = null;
  var ANTWORTEN = [], ERWARTET = {}, GEFRAGT = {}, HINWEIS_ZU = '';

  function werkzeug(id) { return WERKZEUGE.filter(function (w) { return w.id === id; })[0] || null; }
  function knopfText(id) { return werkzeug(id).name + ' öffnen'; }
  function text(v) { return typeof v === 'string' ? v.trim() : ''; }
  // Anzeige des Projekts: [Name, Rest]; ohne Namen ist der erste Teil leer
  function projektTeile(p) {
    p = p || {};
    return [text(p.name), [text(p.kunde), text(p.standort)].filter(Boolean).join(' · ')];
  }

  // ---------- Orte der Werkzeuge
  function orte() { try { return JSON.parse(root.localStorage.getItem(ORTE)) || {}; } catch (e) { return {}; } }
  function ortMerken(id, adresse) {
    var o = orte();
    if (adresse) o[id] = adresse; else delete o[id];
    try { root.localStorage.setItem(ORTE, JSON.stringify(o)); } catch (e) { /* Browser ohne Speicher: es gilt der Dateiname */ }
  }
  // Nur Adressen derselben Art (Datei zu Datei, Server zu demselben Server)
  function passt(adresse, hier) {
    try { var a = new URL(adresse), h = new URL(hier); return a.protocol === h.protocol && a.host === h.host && /\.html?$/i.test(a.pathname); } catch (e) { return false; }
  }
  function ort(id, hier, bekannt) {
    var a = bekannt[id];
    return typeof a === 'string' && passt(a, hier) ? a : new URL(werkzeug(id).datei, hier).href;
  }
  function ortJetzt(id) { return ort(id, root.location.href, orte()); }

  // ---------- Verständigung der offenen Werkzeuge
  function fensterName(id) { return 'suite-' + GRUPPE + '-' + id; }
  function gruppeAus(name) { var m = /^suite-([a-z0-9]+)-[a-z]+$/.exec(name || ''); return m ? m[1] : ''; }
  function sende(art, an) { if (KANAL_OFFEN) KANAL_OFFEN.postMessage({ art: art, an: an || '', von: ICH, gruppe: GRUPPE }); }
  function empfange(ev) {
    var n = ev.data || {};
    if (n.art === 'frage' && n.an === ICH) sende('da');
    if (n.art !== 'da') return;
    ANTWORTEN.push(n);
    delete ERWARTET[n.von];
    if (HINWEIS_ZU === n.von) hinweis('');
  }
  function kanalStart() {
    if (typeof root.BroadcastChannel !== 'function') return;
    try { KANAL_OFFEN = new root.BroadcastChannel(KANAL); } catch (e) { return; }
    KANAL_OFFEN.onmessage = empfange;
    sende('da');
  }
  function gruppenVon(id) { return ANTWORTEN.filter(function (n) { return n.von === id; }).map(function (n) { return n.gruppe; }); }
  // Gruppen der Tabs, in denen das Werkzeug gerade offen ist
  function offenIn(id) {
    if (!KANAL_OFFEN) return Promise.resolve([]);
    ANTWORTEN = [];
    sende('frage', id);
    return new Promise(function (fertig) { setTimeout(fertig, ANTWORT_MS); }).then(function () { return gruppenVon(id); });
  }

  // ---------- Öffnen
  function leer(w) { try { return w.location.href === 'about:blank'; } catch (e) { return false; } }
  // Der leere Aufruf findet einen offenen Tab der Gruppe, ohne ihn neu zu laden
  function nachVorn(id) {
    var w = root.open('', fensterName(id));
    if (!w) { hinweis('Der Browser hat den neuen Tab blockiert. Bitte Pop-ups für diese Seite erlauben.'); return; }
    if (leer(w) || ERWARTET[id]) { w.location.replace(ortJetzt(id)); if (KANAL_OFFEN) ERWARTET[id] = Date.now(); }
    w.focus();
  }
  function oeffne(id) {
    if (!werkzeug(id) || id === ICH) return Promise.resolve();
    hinweis('');
    return offenIn(id).then(function (gruppen) {
      if (!gruppen.length || gruppen.indexOf(GRUPPE) >= 0 || GEFRAGT[id]) { GEFRAGT[id] = false; nachVorn(id); return; }
      GEFRAGT[id] = true;
      hinweis(werkzeug(id).name + ' ist schon in einem anderen Tab offen. Ein weiterer Klick öffnet einen zweiten.');
    });
  }
  // Zurück in diesem Fenster: Hat sich ein geöffnetes Werkzeug nicht gemeldet, lag die Datei wohl nicht dort
  function zurueck() {
    Object.keys(ERWARTET).forEach(function (id) {
      if (Date.now() - ERWARTET[id] < LADEN_MS) return;
      ortMerken(id, null);
      hinweis(werkzeug(id).name + ' nicht gefunden? Die Datei „' + werkzeug(id).datei + '“ in denselben Ordner legen oder das Werkzeug einmal selbst öffnen.', id);
    });
  }

  // ---------- Leiste
  function el(art, klasse, inhalt) { var e = document.createElement(art); if (klasse) e.className = klasse; if (inhalt) e.textContent = inhalt; return e; }
  function hinweis(t, id) {
    HINWEIS_ZU = id || '';
    var k = BOX && BOX.querySelector('.suite-hinweis'); if (!k) return;
    k.querySelector('span').textContent = t; k.hidden = !t;
  }
  function eintrag(w) {
    var li = el('li'), an = w.id === ICH, e = el(an ? 'span' : 'a', 'suite-werkzeug');
    e.appendChild(el('span', 'suite-lang', w.name)); e.appendChild(el('span', 'suite-kurz', w.kurz));
    if (an) e.setAttribute('aria-current', 'page');
    else { e.href = ortJetzt(w.id); e.setAttribute('data-suite', w.id); e.title = knopfText(w.id) + ': ' + w.zweck; }
    li.appendChild(e);
    return li;
  }
  function projektKnopf(o) {
    KNOPF = el(o.beimProjekt ? 'button' : 'span', 'suite-projekt');
    if (o.beimProjekt) { KNOPF.type = 'button'; KNOPF.addEventListener('click', o.beimProjekt); }
    if (o.projektTipp) KNOPF.title = o.projektTipp;
    return KNOPF;
  }
  function projekt(p) {
    if (!KNOPF) return;
    var t = projektTeile(p), neu = t.join('\n'); if (KNOPF._stand === neu) return;
    KNOPF._stand = neu; KNOPF.textContent = '';
    KNOPF.appendChild(t[0] ? el('b', '', t[0]) : el('i', '', LEER));
    if (t[1]) KNOPF.appendChild(el('span', '', ' · ' + t[1]));
  }
  function hinweisKasten() {
    var k = el('div', 'suite-hinweis'), zu = el('button', '', '×');
    k.setAttribute('role', 'status'); k.hidden = true;
    zu.type = 'button'; zu.setAttribute('aria-label', 'Hinweis schließen'); zu.addEventListener('click', function () { hinweis(''); });
    k.appendChild(el('span')); k.appendChild(zu);
    return k;
  }
  function beimKlick(ev) {
    var z = ev.target.closest && ev.target.closest('[data-suite]');
    if (!z || ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
    ev.preventDefault();
    oeffne(z.getAttribute('data-suite'));
  }
  function start(o) {
    ICH = o.ich; GRUPPE = gruppeAus(root.name) || Math.random().toString(36).slice(2, 10);
    root.name = fensterName(ICH);
    ortMerken(ICH, root.location.href.replace(/[?#].*$/, ''));
    LEER = o.leer || LEER;
    BOX = el('section', 'suite'); BOX.setAttribute('aria-label', 'Logistik-Suite');
    BOX.appendChild(o.feld || projektKnopf(o));
    var nav = el('nav'), ul = el('ul'); nav.setAttribute('aria-label', 'Werkzeuge der Logistik-Suite');
    WERKZEUGE.forEach(function (w) { ul.appendChild(eintrag(w)); });
    nav.appendChild(ul); BOX.appendChild(nav); BOX.appendChild(hinweisKasten());
    o.vor.parentNode.insertBefore(BOX, o.vor);
    projekt(null);
    document.addEventListener('click', beimKlick);
    root.addEventListener('focus', zurueck);
    kanalStart();
  }

  return { WERKZEUGE: WERKZEUGE, start: start, projekt: projekt, oeffne: oeffne, knopfText: knopfText, projektTeile: projektTeile, ort: ort, gruppeAus: gruppeAus };
})(typeof window !== 'undefined' ? window : this);
if (typeof module !== 'undefined' && module.exports) module.exports = SUITE;
