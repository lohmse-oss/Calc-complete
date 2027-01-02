(function () {
  'use strict';
  /* Grundlagen der Oberfläche: Zustand, Formate, Eingaben lesen, Ändern mit Rückgängig, Entwurf im Browser.
   * Die Teildateien src/app/NN-*.js teilen sich diesen Gültigkeitsbereich (build.js fügt sie zusammen).
   * Rechnen: window.PZKALK (src/kalk-kern.js), Prüfen und Datei: window.PZKALKSCHEMA (src/schema.js). */
  var K = window.PZKALK, SC = window.PZKALKSCHEMA, V = window.PZKALKV, RS = window.PZKALKRISIKO, MC = window.PZKALKMC, SD = window.PZKALKSTAMM, GR = window.PZKALKGROB, ZF = window.PZZAHL,
    AN = window.PZKALKAN, GV = window.PZKALKGUV, ZI = window.PZKALKZIEL, ST = window.PZKALKST, PG = window.PZKALKPV, KZ = window.PZKALKKZ, WR = window.PZKALKWR;
  // Schalter: Stammdaten je Gesellschaft sind technisch vorgesehen (src/stammdaten.js), aber noch nicht zur Nutzung freigegeben
  // (docs/OFFENE-PUNKTE.md). Nur der Oberflächentest schaltet sie über window.KALK_TEST.stammdaten ein.
  var FUNKTIONEN = { stammdaten: !!(window.KALK_TEST && window.KALK_TEST.stammdaten) };
  var VERSION = window.KALK_VERSION || '';
  var ENTWURF_KEY = 'kalk-entwurf', LEISTE_KEY = 'kalk-kennzahlen', VGL_KEY = 'kalk-vergleich';

  // ───── DOM ─────
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // ───── Zahlen (deutsches Format) ─────
  var NF = {};
  function nf(d) { return NF[d] || (NF[d] = new Intl.NumberFormat('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d })); }
  function istZahl(v) { return typeof v === 'number' && isFinite(v); }
  function zahl(v, d) { return istZahl(v) ? nf(d || 0).format(Math.abs(v) < 0.5 * Math.pow(10, -(d || 0)) ? 0 : v).replace(/^-/, '−') : '–'; }
  function euro(v, d) { return istZahl(v) ? zahl(v, d || 0) + ' €' : '–'; }
  // Preis mit den Nachkommastellen seines Preisbausteins (Kern: unter 10 € vier, sonst zwei)
  function euroPreis(v, kt) { return euro(v, kt && typeof kt.stellen === 'number' ? kt.stellen : 2); }
  function pct(v, d) { return istZahl(v) ? zahl(v * 100, d === undefined ? 1 : d) + ' %' : '–'; }
  // Kompakt für Kennzahlen: 3.670.353 € → 3,67 Mio. €
  function euroK(v) {
    if (!istZahl(v)) return '–';
    var a = Math.abs(v);
    if (a >= 1e6) return zahl(v / 1e6, 2) + ' Mio. €';
    if (a >= 1e4) return zahl(v / 1e3, 0) + ' T€';
    return euro(v, 0);
  }
  // Eingabe lesen und rechnen (src/pzt/zahl.js, in allen Werkzeugen gleich): „1.234,5“, „6 %“, „12*250“ → Zahl; leer → null; sonst NaN
  function liesZahl(s, o) {
    var r = ZF.feld(s, null, Object.assign({ prozent: true, relativ: false }, o));
    return r.leer ? null : r.fehler ? NaN : r.wert;
  }
  function slug(s) { return String(s || 'kalkulation').toLowerCase().replace(/[äöüß]/g, function (c) { return { 'ä': 'ae', 'ö': 'oe', 'ü': 'ue', 'ß': 'ss' }[c]; }).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'kalkulation'; }
  function summe(a) { var s = 0; a.forEach(function (x) { s += istZahl(x) ? x : 0; }); return s; }
  function jw(m, j, d) { if (m === null || m === undefined) return d; if (typeof m === 'number') return m; return m[j] !== undefined ? m[j] : d; }
  // Wert eines Jahres mit „wie Vorjahr“ (wie der Kern): fehlt das Jahr, gilt der letzte Wert davor
  function jwVorjahr(m, j, jahre, d) {
    if (m === null || m === undefined || typeof m !== 'object') return jw(m, j, d);
    if (m[j] !== undefined) return m[j];
    for (var k = jahre.indexOf(j) - 1; k >= 0; k--) if (m[jahre[k]] !== undefined) return m[jahre[k]];
    return d;
  }

  // ───── Zustand ─────
  var S = {
    P: null,                 // Projektakte (Schema src/schema.js)
    meta: { titel: '', gespeichert: '', datei: '' },
    R: null, pr: null,       // Ergebnis des Kerns, Prüfung des Schemas
    pruef: [],               // Prüfungen mit Ampel (09-pruefung.js)
    view: 'start', jahr: 'lz', sel: {}, offen: {}, filter: {}, reiter: {},
    undo: [], redo: [], dirty: false, gespeichertUm: null, gespeichertP: null, vgl: 'gespeichert', vglCache: null
  };

  // Pfade in der Projektakte: Liste von Schlüsseln, z. B. ['personal', 0, 'fteNetto', '2029']
  // Schlüssel bleiben Texte („0“ greift auch in Listen); fehlende Zwischenstufen werden immer Objekte, Listen legt nur die Ansicht an.
  // Pfade kommen aus data-p, also mittelbar aus Kennungen der Datei: Schlüssel des Objektprototyps nie lesen oder schreiben
  function pfad(p) { var t = Array.isArray(p) ? p.map(String) : String(p).split('.'); if (t.some(function (k) { return k === '__proto__' || k === 'constructor' || k === 'prototype'; })) throw new Error('Unzulässiger Pfad: ' + t.join('.')); return t; }
  function hole(o, p) { p = pfad(p); for (var i = 0; i < p.length; i++) { if (o === null || o === undefined) return undefined; o = o[p[i]]; } return o; }
  // setze(o, p, v): legt fehlende Objekte an; v === undefined/null löscht den Schlüssel und räumt leere Objekte auf
  function setze(o, p, v) {
    p = pfad(p);
    var kette = [o];
    for (var i = 0; i < p.length - 1; i++) {
      if (o[p[i]] === null || o[p[i]] === undefined || typeof o[p[i]] !== 'object') { if (v === undefined || v === null) return; o[p[i]] = {}; }
      o = o[p[i]]; kette.push(o);
    }
    var k = p[p.length - 1];
    if (v === undefined || v === null) {
      if (Array.isArray(o)) o.splice(+k, 1); else delete o[k];
      // leere Objekte aufräumen, aber nie einen Listeneintrag und nie bis in die Liste selbst
      for (var j = kette.length - 1; j > 0; j--) {
        var x = kette[j];
        if (Array.isArray(x) || Array.isArray(kette[j - 1]) || Object.keys(x).length) break;
        delete kette[j - 1][p[j - 1]];
      }
    } else o[k] = v;
  }
  function kopie(x) { return JSON.parse(JSON.stringify(x)); }

  // ───── Rechnen und Ändern ─────
  function rechnen() {
    S.pr = SC.pruefe(S.P);
    try { S.R = K.rechne(S.P); } catch (e) { S.R = { gesperrt: true, fehler: ['Rechenkern: ' + e.message], hinweise: [] }; }
    pruefenNeu();
  }
  function ok() { return S.R && !S.R.gesperrt; }
  function jahre() { return ok() ? S.R.jahre : jahreAusZeitraum(); }
  function jahreAusZeitraum() {
    var z = (S.P && S.P.zeitraum) || {}, a = parseInt(String(z.sop || '').slice(0, 4), 10), b = parseInt(String(z.eop || '').slice(0, 4), 10), out = [];
    if (a && b && b >= a && b - a < 30) for (var j = a; j <= b; j++) out.push(j);
    return out;
  }
  // aendere(fn, text): fn ändert S.P; Rückgängig hält den Stand davor fest
  // Jeder Schritt merkt sich den Ort (Ansicht und Auswahl), an dem er entstand: Rückgängig und Wiederholen springen dorthin,
  // auch wenn die Änderung die Ansicht gewechselt hat (z. B. Kostenblock einer Position).
  // Verlauf: je Änderung der Stand davor (p), ein Text, der Ort (Ansicht und Auswahl) und die Uhrzeit. Rückgängig und Wiederholen
  // springen an den Ort der Änderung, damit sichtbar ist, was sich zurückstellt.
  function aendere(fn, text) {
    var vor = JSON.stringify(S.P), wo = ort();
    fn(S.P);
    var zuschlag = UE.zuschlagNachziehen(S.P), nach = JSON.stringify(S.P);
    if (nach === vor) return false;
    S.undo.push({ p: vor, text: text || '', ort: wo, zeit: Date.now() }); if (S.undo.length > 200) S.undo.shift();
    S.redo = []; S.dirty = nach !== S.gespeichertP;
    nachAenderung();
    if (zuschlag) melde('Schichtzuschlag neu gerechnet: ' + anz(zuschlag, 'Funktion', 'Funktionen') + ' aus dem Prozesszeitentool');
    return true;
  }
  // E2: Der Entwurf wird nach einer Änderung verzögert gesichert (eine Serialisierung je Eingabepause statt je Tastendruck);
  // Seitenwechsel, Schließen und Ausblenden sichern sofort (entwurfJetzt in 10-datei.js)
  function nachAenderung() { rechnen(); entwurfPlanen(); zeichne(); }
  function ort() { return { view: S.view, sel: S.sel[S.view] }; }
  function springe(o) {
    if (!o || !REG_BY[o.view]) return;
    S.view = o.view; if (o.sel !== undefined) S.sel[o.view] = o.sel;
    if (location.hash !== '#/' + o.view) history.replaceState(null, '', '#/' + o.view);
  }
  // ort: wo die Änderung begann (Ziel von Rückgängig); nachOrt: wo ihr Ergebnis zu sehen war (Ziel von Wiederholen), z. B. die neu
  // angelegte Zeile. Die Aktionen wählen eine neue Zeile erst nach aendere aus, daher wird nachOrt beim ersten Rückgängig gemerkt.
  function verlaufSchritt(von, nach, zurueck) {
    var u = von.pop(); if (!u) return null;
    if (zurueck && !u.nachOrt && u.ort) u.nachOrt = { view: u.ort.view, sel: S.sel[u.ort.view] };
    nach.push({ p: JSON.stringify(S.P), text: u.text, ort: u.ort, nachOrt: u.nachOrt, zeit: u.zeit }); S.P = JSON.parse(u.p);
    S.dirty = u.p !== S.gespeichertP;
    return u;
  }
  // n < 0: n Schritte zurück, n > 0: n Schritte vor; gezeichnet und gemeldet wird einmal am Ende
  function verlaufGehe(n) {
    var k = Math.abs(n), u = null, z = 0;
    for (var i = 0; i < k; i++) { var x = n < 0 ? verlaufSchritt(S.undo, S.redo, true) : verlaufSchritt(S.redo, S.undo, false); if (!x) break; u = x; z++; }
    if (!u) return;
    springe(n < 0 ? u.ort : u.nachOrt || u.ort); nachAenderung();
    melde((n < 0 ? 'Rückgängig' : 'Wiederholt') + (z > 1 ? ' (' + z + ' Schritte)' : '') + (u.text ? ': ' + u.text : ''));
  }
  function rueckgaengig() { verlaufGehe(-1); }
  function wiederholen() { verlaufGehe(1); }
  function lade(P, meta, quelle) {
    S.P = P; S.meta = { titel: (meta && meta.titel) || '', gespeichert: (meta && meta.gespeichert) || '', datei: (meta && meta.datei) || '', ergebnis: (meta && meta.ergebnis) || '' };
    S.undo = []; S.redo = []; S.sel = {}; S.offen = {}; S.dirty = false; S.gespeichertUm = null; S.gespeichertP = JSON.stringify(P);
    rechnen();
    var js = jahre();
    if (S.jahr !== 'lz' && js.indexOf(+S.jahr) < 0) S.jahr = 'lz';
    entwurfSichern(quelle);
    zeichne();
  }

  // ───── Entwurf im Browser (überlebt das Neuladen; die Datei bleibt das Original) ─────
  // Der Entwurf schützt vor verlorener Arbeit beim Neuladen. Scheitert das Sichern (Speicher voll, privater Modus), einmal sagen,
  // dass nur die Datei den Stand hält, statt still Sicherheit vorzutäuschen.
  var entwurfGewarnt = false, entwurfT = null, ENTWURF_PAUSE = 800;
  function entwurfPlanen() { clearTimeout(entwurfT); entwurfT = setTimeout(entwurfSichern, ENTWURF_PAUSE); }
  function entwurfJetzt() { if (entwurfT) entwurfSichern(); }
  function entwurfSichern() {
    clearTimeout(entwurfT); entwurfT = null;
    try { localStorage.setItem(ENTWURF_KEY, JSON.stringify({ datei: SC.datei(S.P, dateiMeta()), meta: S.meta, dirty: S.dirty, zeit: new Date().toISOString() })); entwurfGewarnt = false; }
    catch (e) { if (!entwurfGewarnt && S.P) { entwurfGewarnt = true; setTimeout(function () { melde('Entwurf konnte nicht im Browser gesichert werden (Speicher voll oder gesperrt): bitte als Datei speichern'); }, 0); } }
  }
  // Alle Reiter teilen sich einen Entwurf: Ändert ein anderer Reiter ihn, steht hier einmal ein Hinweis (storage meldet nur fremde Reiter)
  var reiterGemeldet = false;
  window.addEventListener('storage', function (e) {
    if (e.key !== ENTWURF_KEY || !e.newValue || reiterGemeldet) return;
    reiterGemeldet = true; melde('Ein zweiter Reiter ist offen. Der Browser sichert nur den zuletzt geänderten Stand: Kalkulation als Datei speichern.');
  });
  function entwurfLesen() {
    try { var t = localStorage.getItem(ENTWURF_KEY); return t ? JSON.parse(t) : null; } catch (e) { return null; }
  }
  function titel() { return (S.P && S.P.kopf && S.P.kopf.name) || S.meta.titel || ''; }

  // ───── Meldungen ─────
  var toastT = null;
  // melde(text, aktion): aktion = { text, act } setzt einen Knopf daneben (AKTIONEN), { text, suite } öffnet ein anderes Werkzeug; die
  // Meldung steht dann länger
  function melde(text, aktion) {
    var t = $('#toast'); t.textContent = text; t.classList.add('an'); t.classList.toggle('mit-aktion', !!aktion);
    if (aktion) t.insertAdjacentHTML('beforeend', ' <button type="button" class="btn klein" ' + (aktion.suite ? 'data-suite="' + aktion.suite : 'data-act="' + aktion.act) + '">' + esc(aktion.text) + '</button>');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('an'); }, aktion ? 8000 : 3200);
  }
  // Dialog: frage(titel, html, knöpfe) → Promise mit dem Wert des gewählten Knopfs (Esc: null)
  function frage(kopf, html, knoepfe) {
    var d = $('#dlg');
    knoepfe = knoepfe || [{ wert: true, text: 'OK', prim: true }];
    d.innerHTML = '<form method="dialog"><div class="dlg-k"><h3>' + esc(kopf) + '</h3>' + html + '</div><div class="dlg-f">' +
      knoepfe.map(function (k, i) { return '<button class="btn' + (k.prim ? ' prim' : '') + '" value="' + i + '">' + esc(k.text) + '</button>'; }).join('') + '</div></form>';
    return new Promise(function (res) {
      d.onclose = function () { var i = d.returnValue; res(i !== '' && knoepfe[+i] ? knoepfe[+i].wert : null); };
      d.returnValue = ''; d.showModal(); erklDialog(d);
      var p = d.querySelector('.btn.prim'); if (p) p.focus();
    });
  }
