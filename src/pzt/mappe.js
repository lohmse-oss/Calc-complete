/* Projektmappe: ein gemeinsamer Ordner (zum Beispiel ein synchronisierter SharePoint-Ordner), in dem Lagerplaner, Prozesszeitentool,
 * Kalkulationstool und Leitstand ihre freigegebenen Stände ablegen und die der anderen finden. Muster wie im Modellnavigator des
 * Betriebsmodells: Ordner wählen (Leserecht), lesen, Ordner im Browser merken, Schreibrecht erst beim Freigeben; ohne Ordnerzugriff
 * des Browsers Dateiauswahl des Ordners und Download.
 *
 * Regeln der Mappe:
 * - Freigaben liegen in <Mappe>/freigaben/ und werden nie überschrieben. Jede Freigabe ist eine neue Datei
 *   <Kunde>_<Standort>_<Projekt>_<Werkzeug>_<Inhalt>_<JJJJ-MM-TT-hhmm>.json (dateiName); gleicher Name in derselben Minute: -2, -3.
 *   Ohne Projektangaben und in Ständen vor dem 23.12.2026: <format>-<JJJJ-MM-TT-hhmmss>[-<Kürzel>].json. Beide bleiben lesbar.
 * - Erkannt wird am Inhalt (Feld format), nicht am Dateinamen. Auch von Hand abgelegte Übergaben zählen, in der Mappe selbst oder in
 *   freigaben/.
 * - Eine Freigabe trägt das Feld freigabe = { zeit (ISO), von (Kürzel), werkzeug }. Es ist optional; Empfänger ignorieren es.
 * - Der neueste Stand eines Formats ist der mit der spätesten Zeit: freigabe.zeit, sonst erstellt, sonst Zeit im Dateinamen, sonst
 *   Änderungszeit der Datei. Maßgeblich ist er, solange der Leitstand in seinen Vorgaben (Feld massgeblich) keinen anderen festlegt.
 * - Der Projektkopf (Feld projekt) kommt vom Leitstand: { name, kunde, standort, nummer, kennung }. Die kennung bleibt gleich, wenn sich
 *   Namen ändern; die Werkzeuge geben sie weiter. standort ist Text, beim Lagerplaner { id, name }.
 *
 * - Arbeitsdateien eines Werkzeugs (Projektdatei, Kalkulation, Planung) liegen in einem eigenen Unterordner der Mappe, etwa
 *   <Mappe>/kalkulation/ (legeAb, arbeitsdateien). Die anderen Werkzeuge lesen ihn nicht; auch dort wird nie überschrieben.
 * - Eine neue Fassung ohne Änderung für den Empfänger gilt nicht als neu (ohneAenderung): Zeit, Herkunft und Festlegungen zählen nicht,
 *   die Projektnummer nur für die Kalkulation, die Gerätezahl des Layouts nicht (sie führt das Prozesszeitentool).
 *
 * Dieselbe Datei liegt in vier Repositorys und bleibt gleich: Prozessplaner src/mappe.js (Vorlage), Calc-complete src/pzt/mappe.js,
 * Lagerplaner src/js/00b-mappe.js, Leitstand src/js/00-mappe.js. Die Oberfläche dazu baut jedes Werkzeug selbst.
 *
 * Rein (auch in Node):   stempel, kuerzel, dateiName, dateiname, mitFreigabe, eintrag, ordne, neueste, massgeblich, standortText, wann,
 *                        ohneAenderung, FORMATE, ORDNER
 * Browser:               kann, waehle, ausDateien, gemerkt, oeffne, lies, schreibe, gibFrei, legeAb, arbeitsdateien, merke,
 *                        vergiss, kuerzelLesen, kuerzelSetzen
 * waehle merkt den gewählten Ordner sofort. Bleibt es nach einer Rückfrage beim bisherigen, setzt merke(Ordner) ihn zurück; merke(null)
 * vergisst ihn. Beide Aufrufe melden true oder false (Browser ohne Speicher).
 */
(function (root) {
  'use strict';
  var FORMATE = { 'lp-layout': 'Layout des Lagerplaners', 'lp-uebergabe': 'Übergabe des Lagerplaners', 'pzt-uebergabe': 'Übergabe des Prozesszeitentools', 'kalk-ergebnis': 'Ergebnis der Kalkulation', 'ls-vorgaben': 'Vorgaben des Leitstands' };
  var NAME = { 'lp-layout': ['Lagerplaner', 'Layout'], 'lp-uebergabe': ['Lagerplaner', 'Uebergabe'], 'pzt-uebergabe': ['Prozesszeiten', 'Uebergabe'], 'kalk-ergebnis': ['Kalkulation', 'Ergebnis'], 'ls-vorgaben': ['Leitstand', 'Vorgaben'] };
  var ORDNER = 'freigaben', MAX_DATEIEN = 400, MAX_BYTES = 40e6, ZUGLEICH = 6, DB = 'pz-projektmappe', LS_KUERZEL = 'pz-projektmappe.kuerzel';
  var ERKENNE = /"format"\s*:\s*"(lp-layout|lp-uebergabe|pzt-uebergabe|kalk-ergebnis|ls-vorgaben)"/;

  // ---------- rein
  function zwei(n) { return (n < 10 ? '0' : '') + n; }
  function text(v, max) { return typeof v === 'string' ? v.replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, max || 120) : ''; }
  function stempel(d) { return d.getFullYear() + '-' + zwei(d.getMonth() + 1) + '-' + zwei(d.getDate()) + '-' + zwei(d.getHours()) + zwei(d.getMinutes()) + zwei(d.getSeconds()); }
  function ausStempel(name) {
    var m = /(\d{4})-(\d\d)-(\d\d)-(\d\d)(\d\d)(\d\d)?(?!\d)/.exec(String(name || '')); if (!m) return NaN;
    return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)).getTime();
  }
  function kuerzel(t) { return String(t || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '').slice(0, 8); }
  // Standort als Text; der Lagerplaner führt ihn als { id, name }
  function standortText(p) { var s = p && p.standort; return text(s && typeof s === 'object' ? s.name || s.id : s); }
  // Teil eines Dateinamens: ohne Zeichen, die Windows oder SharePoint ablehnen; _ trennt die Teile, innen steht -
  function teil(t) { return text(t, 60).replace(/[^A-Za-z0-9ÄÖÜäöüß.]+/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 30).replace(/[-.]+$/, ''); }
  // Gemeinsamer Dateiname aller Werkzeuge, ohne Endung: Kunde_Standort_Projekt_Werkzeug_Inhalt_JJJJ-MM-TT-hhmm; Fehlendes entfällt
  function dateiName(projekt, werkzeug, inhalt, zeit) {
    var p = projekt && typeof projekt === 'object' ? projekt : {};
    return [p.kunde, standortText(p), p.name, werkzeug, inhalt].map(teil).filter(Boolean).concat([stempel(zeit || new Date()).slice(0, 15)]).join('_');
  }
  // Name einer Freigabe; ohne Projektangaben der frühere mit Format und Kürzel
  function dateiname(format, zeit, von, projekt) {
    var p = projekt && typeof projekt === 'object' ? projekt : {}, n = NAME[format], k = kuerzel(von);
    if (n && (teil(p.kunde) || teil(standortText(p)) || teil(p.name))) return dateiName(p, n[0], n[1], zeit) + '.json';
    return format + '-' + stempel(zeit) + (k ? '-' + k : '') + '.json';
  }
  // Kopie des Stands mit dem Feld freigabe; der übergebene Stand bleibt unverändert
  function mitFreigabe(daten, f) {
    var k = {}; Object.keys(daten).forEach(function (n) { k[n] = daten[n]; });
    k.freigabe = { zeit: (f.zeit || new Date()).toISOString(), von: kuerzel(f.von), werkzeug: text(f.werkzeug, 60) };
    return k;
  }
  // Eintrag der Mappe aus einem gelesenen Stand; null, wenn es keine bekannte Übergabe ist
  function eintrag(daten, meta) {
    if (!daten || typeof daten !== 'object' || Array.isArray(daten) || !Object.prototype.hasOwnProperty.call(FORMATE, daten.format)) return null;
    meta = meta || {};
    var f = daten.freigabe && typeof daten.freigabe === 'object' ? daten.freigabe : {}, p = daten.projekt && typeof daten.projekt === 'object' ? daten.projekt : {};
    var pfad = String(meta.pfad || ''), name = pfad.split('/').pop(), z = Date.parse(f.zeit), q = 'freigabe';
    if (!isFinite(z)) { z = Date.parse(daten.erstellt); q = 'erstellt'; }
    if (!isFinite(z)) { z = ausStempel(name); q = 'name'; }
    if (!isFinite(z)) { z = Number(meta.geaendert) || 0; q = 'datei'; }
    var von = kuerzel(f.von);
    return { pfad: pfad, name: name, format: daten.format, formatVersion: Number(daten.formatVersion) || 1, titel: FORMATE[daten.format], zeit: z, zeitQuelle: q,
      von: von, werkzeug: text(f.werkzeug, 60), projekt: text(p.name), projektKennung: text(p.kennung, 40), freigegeben: q === 'freigabe', kennung: daten.format + '|' + z + '|' + von, daten: daten };
  }
  function ordne(liste) { return (liste || []).slice().sort(function (a, b) { return b.zeit - a.zeit || (a.pfad < b.pfad ? -1 : a.pfad > b.pfad ? 1 : 0); }); }
  function neueste(liste, format) { var l = ordne(liste).filter(function (e) { return e.format === format; }); return l.length ? l[0] : null; }
  function standortId(e) { var s = e.daten && e.daten.projekt && e.daten.projekt.standort; return s && typeof s === 'object' ? text(s.id) : ''; }
  // Maßgeblicher Stand eines Formats (beim Lagerplaner je Standort): der im Leitstand festgelegte, sonst der neueste. Festgelegt wird in den
  // neuesten Vorgaben: massgeblich = [{ format, standort?, zeit, von }]; fehlt die Datei in der Mappe, gilt der neueste.
  function massgeblich(liste, format, standort) {
    var l = ordne(liste).filter(function (e) { return e.format === format && (standort === undefined || standortId(e) === standort); });
    var v = format === 'ls-vorgaben' ? null : neueste(liste, 'ls-vorgaben'), F = v && Array.isArray(v.daten.massgeblich) ? v.daten.massgeblich : [];
    var fest = l.filter(function (e) {
      return F.some(function (f) { return f && f.format === format && text(f.standort) === standortId(e) && Date.parse(f.zeit) === e.zeit && kuerzel(f.von) === e.von; });
    });
    return fest[0] || l[0] || null;
  }
  function wann(ms) { if (!ms) return '–'; var d = new Date(ms); return zwei(d.getDate()) + '.' + zwei(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + zwei(d.getHours()) + ':' + zwei(d.getMinutes()); }

  // ---------- Browser: gemerkter Ordner (IndexedDB; nur dort lässt sich ein Ordner des Rechners ablegen) und Kürzel
  function idb(modus, fn) {
    return new Promise(function (ok, fehl) {
      var r; try { r = root.indexedDB.open(DB, 1); } catch (e) { fehl(e); return; }
      r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
      r.onerror = function () { fehl(r.error); };
      r.onsuccess = function () {
        try { var tx = r.result.transaction('kv', modus), q = fn(tx.objectStore('kv')); tx.oncomplete = function () { r.result.close(); ok(q && q.result); }; tx.onerror = function () { r.result.close(); fehl(tx.error); }; }
        catch (e) { fehl(e); }
      };
    });
  }
  function gemerkt() { return kann() ? idb('readonly', function (s) { return s.get('ordner'); }).then(function (h) { return h || null; }, function () { return null; }) : Promise.resolve(null); }
  function merke(h) { if (!h) return vergiss(); return idb('readwrite', function (s) { return s.put(h, 'ordner'); }).then(function () { return true; }, function () { return false; }); }
  function vergiss() { return idb('readwrite', function (s) { return s.delete('ordner'); }).then(function () { return true; }, function () { return false; }); }
  function kuerzelLesen() { try { return kuerzel(root.localStorage.getItem(LS_KUERZEL)); } catch (e) { return ''; } }
  function kuerzelSetzen(t) { try { root.localStorage.setItem(LS_KUERZEL, kuerzel(t)); } catch (e) { /* ohne lokalen Speicher gilt das Kürzel nur für diesen Besuch */ } return kuerzel(t); }

  // ---------- Inhalt zweier Fassungen
  var OHNE_INHALT = ['erstellt', 'freigabe', 'quellen', 'massgeblich', 'werkzeug'];
  function geordnet(v) {
    if (Array.isArray(v)) return v.map(geordnet);
    if (!v || typeof v !== 'object') return v;
    var o = {}; Object.keys(v).sort().forEach(function (k) { o[k] = geordnet(v[k]); });
    return o;
  }
  // Was eine Fassung dem Empfänger sagt, als Text zum Vergleichen
  function inhaltFuer(d, format, empfaenger) {
    var o = JSON.parse(JSON.stringify(d || {}));
    OHNE_INHALT.forEach(function (k) { delete o[k]; });
    if (empfaenger !== 'kalk' && o.projekt) delete o.projekt.nummer;
    if (format === 'lp-layout' && Array.isArray(o.ffz)) o.ffz.forEach(function (f) { if (f) { delete f.anzahl; delete f.anzahlFehlt; } });
    return JSON.stringify(geordnet(o));
  }
  function traegtZeit(e, zeit) {
    var d = e.daten || {}, L = [d.freigabe && d.freigabe.zeit]; if (e.format === 'lp-layout' || !L[0]) L.push(d.erstellt);
    return L.some(function (t) { return Math.abs(Date.parse(t) - zeit) < 1000; });
  }
  // true, wenn die Fassung e dem Empfänger ('kalk' | 'pzt' | 'lp') nichts anderes sagt als die übernommene mit dieser Zeit (ISO oder ms).
  // Dafür muss die übernommene noch in der Mappe liegen, sonst gilt e als neu.
  function ohneAenderung(eintraege, e, zeit, empfaenger) {
    var t = typeof zeit === 'number' ? zeit : Date.parse(zeit); if (!e || !isFinite(t)) return false;
    var L = (eintraege || []).filter(function (x) { return x.format === e.format && standortId(x) === standortId(e) && traegtZeit(x, t); });
    if (!L.length) return false;
    var jetzt = inhaltFuer(e.daten, e.format, empfaenger);
    return L.every(function (x) { return inhaltFuer(x.daten, x.format, empfaenger) === jetzt; });
  }

  // ---------- Browser: Ordner
  function kann() { return typeof root.showDirectoryPicker === 'function'; }
  async function recht(h, modus, fragen) {
    if (!h || typeof h.queryPermission !== 'function') return !!h;
    if ((await h.queryPermission({ mode: modus })) === 'granted') return true;
    return fragen ? (await h.requestPermission({ mode: modus })) === 'granted' : false;
  }
  function lesbar(name) { return /\.json$/i.test(name) && !/^[.~]/.test(name); }
  async function sammle(h) {
    var L = [];
    async function ebene(dir, vor) {
      for await (var x of dir.values()) {
        if (x.kind === 'file' && lesbar(x.name)) L.push({ pfad: vor + x.name, handle: x });
      }
    }
    try { await ebene(await h.getDirectoryHandle(ORDNER), ORDNER + '/'); } catch (e) { if (!e || e.name !== 'NotFoundError') throw e; }
    await ebene(h, '');
    return L;
  }
  // Höchstens MAX_DATEIEN lesen: erst freigaben/, darin die neuesten nach dem Zeitstempel im Namen; nicht die Reihenfolge des Ordners
  function auswahl(L) {
    if (L.length <= MAX_DATEIEN) return L;
    function rang(x) { return [x.pfad.indexOf(ORDNER + '/') === 0 ? 0 : 1, -(ausStempel(x.pfad) || 0)]; }
    return L.map(function (x) { return { x: x, r: rang(x) }; }).sort(function (a, b) { return a.r[0] - b.r[0] || a.r[1] - b.r[1]; }).slice(0, MAX_DATEIEN).map(function (o) { return o.x; });
  }
  // Ordner wählen. Ergebnis: Mappe { name, handle } oder null (abgebrochen). Ohne Ordnerzugriff des Browsers: Fehler mit name
  // 'KeinOrdnerzugriff'; das Werkzeug öffnet dann die Dateiauswahl des Ordners und ruft ausDateien.
  async function waehle() {
    if (!kann()) { var k = new Error('Dieser Browser bietet keinen Ordnerzugriff'); k.name = 'KeinOrdnerzugriff'; throw k; }
    var h;
    try { h = await root.showDirectoryPicker({ id: 'projektmappe', mode: 'read' }); } catch (e) { if (e && e.name === 'AbortError') return null; var f = new Error(e && e.message || 'Ordnerauswahl nicht möglich'); f.name = 'KeinOrdnerzugriff'; throw f; }
    await merke(h);
    return { name: h.name, handle: h };
  }
  // Gemerkten Ordner öffnen. fragen = true nur aus einem Klick heraus (der Browser fragt sonst nicht nach dem Recht).
  async function oeffne(h, fragen) { return h && (await recht(h, 'read', !!fragen)) ? { name: h.name, handle: h } : null; }
  // Mappe aus der Dateiauswahl eines Ordners (input webkitdirectory): nur lesen, Freigaben gehen als Download
  function ausDateien(dateien) {
    var fs = Array.prototype.slice.call(dateien || []), name = '', L = [];
    fs.forEach(function (f) {
      var t = String(f.webkitRelativePath || f.name).split('/'); if (t.length > 1) { name = name || t[0]; t = t.slice(1); }
      if (!lesbar(f.name) || !(t.length === 1 || (t.length === 2 && t[0] === ORDNER))) return;
      L.push({ pfad: t.join('/'), datei: f });
    });
    return { name: name || 'Ordner', handle: null, dateien: L };
  }
  // Eine Datei der Mappe: { eintrag }, { fehler } oder {} (keine Freigabe)
  async function liesDatei(x) {
    try {
      var d = x.datei || await x.handle.getFile();
      if (d.size > MAX_BYTES) return {};
      var t = (await d.text()).replace(/^\uFEFF/, ''); if (!ERKENNE.test(t)) return {};
      return { eintrag: eintrag(JSON.parse(t), { pfad: x.pfad, geaendert: d.lastModified }) };
    } catch (e) { return { fehler: x.pfad + ': ' + (e && e.message || 'nicht lesbar') }; }
  }
  // Mappe lesen: { eintraege (neueste zuerst), gelesen, fehler[] }. fortschritt(gelesen, alle) ist optional. Mehrere Dateien werden zugleich
  // gelesen: In einem synchronisierten Ordner lädt der Browser jede Datei erst aus dem Netz. Die Reihenfolge im Ergebnis bleibt die des Ordners.
  async function lies(mappe, fortschritt) {
    var alle = mappe.handle ? await sammle(mappe.handle) : (mappe.dateien || []), L = auswahl(alle), R = [], naechste = 0, fertig = 0;
    async function reihe() {
      while (naechste < L.length) { var i = naechste++; R[i] = await liesDatei(L[i]); fertig++; if (fortschritt) fortschritt(fertig, L.length); }
    }
    var reihen = []; while (reihen.length < ZUGLEICH) reihen.push(reihe());
    await Promise.all(reihen);
    var fehler = R.map(function (r) { return r.fehler; }).filter(Boolean);
    if (alle.length > L.length) fehler.push((alle.length - L.length) + ' ältere Dateien; gelesen werden höchstens ' + MAX_DATEIEN + ', die neuesten Freigaben zuerst');
    return { eintraege: ordne(R.map(function (r) { return r.eintrag; }).filter(Boolean)), gelesen: L.length, fehler: fehler };
  }
  // Neue Datei im Unterordner anlegen. Überschrieben wird nie: Ist der Name vergeben, entsteht <name>-2<endung>
  async function neueDatei(dir, name, endung) {
    var frei = name, n = 1;
    for (;;) {
      try { await dir.getFileHandle(frei); n++; frei = name.slice(0, name.length - endung.length) + '-' + n + endung; }
      catch (e) { if (e && e.name === 'NotFoundError') return frei; throw e; }
    }
  }
  function ohneBom(t) { return t.replace(/^\uFEFF/, ''); }   // der Browser lässt die Kennung am Dateianfang (CSV) beim Lesen weg
  // Ergebnis: { ok: true, pfad } oder { ok: false, grund: 'kein-ordner' | 'recht' | 'fehler', meldung }
  async function schreibeIn(mappe, ordner, name, inhalt) {
    if (!mappe || !mappe.handle) return { ok: false, grund: 'kein-ordner', meldung: 'Kein Ordner mit Schreibzugriff gewählt' };
    try {
      if (!(await recht(mappe.handle, 'readwrite', true))) return { ok: false, grund: 'recht', meldung: 'Schreibrecht für den Ordner nicht erteilt' };
      var dir = await mappe.handle.getDirectoryHandle(ordner, { create: true }), frei = await neueDatei(dir, name, /((\.(pzt|calc))?\.[a-z0-9]+)?$/i.exec(name)[0]);
      var fh = await dir.getFileHandle(frei, { create: true }), w = await fh.createWritable();
      await w.write(inhalt); await w.close();
      if (ohneBom(await (await fh.getFile()).text()) !== ohneBom(inhalt)) return { ok: false, grund: 'fehler', meldung: 'Die Datei wurde nicht vollständig geschrieben' };
      return { ok: true, pfad: ordner + '/' + frei };
    } catch (e) { return { ok: false, grund: 'fehler', meldung: e && e.message || 'Schreiben nicht möglich' }; }
  }
  function schreibe(mappe, name, inhalt) { return schreibeIn(mappe, ORDNER, name, inhalt); }
  // Arbeitsdatei im Unterordner des Werkzeugs ablegen; Ergebnis wie schreibe
  function legeAb(mappe, ordner, name, inhalt) { return schreibeIn(mappe, ordner, name, inhalt); }
  // Arbeitsdateien des Unterordners, neueste zuerst nach dem Zeitstempel im Namen: [{ name, zeit, lies() → Text }]. Gelesen wird erst
  // beim Öffnen; ohne Ordner oder Ordnerzugriff ist die Liste leer
  async function arbeitsdateien(mappe, ordner, endung) {
    if (!mappe || !mappe.handle) return [];
    var L = [], dir;
    try { dir = await mappe.handle.getDirectoryHandle(ordner); } catch (e) { return []; }
    for await (var x of dir.values()) if (x.kind === 'file' && x.name.slice(-endung.length).toLowerCase() === endung) L.push(arbeitsdatei(x));
    return L.sort(function (a, b) { return b.zeit - a.zeit || b.nr - a.nr; });
  }
  function arbeitsdatei(x) {
    var nr = /-\d{4}-(\d+)\.[a-z.]+$/i.exec(x.name);
    return { name: x.name, zeit: ausStempel(x.name) || 0, nr: nr ? +nr[1] : 1, lies: async function () { return (await x.getFile()).text(); } };
  }
  // Stand freigeben: Feld freigabe setzen, Namen bilden, in die Mappe schreiben. opt = { von, werkzeug, text(daten) → Dateiinhalt }.
  // Ergebnis wie schreibe, dazu name, inhalt und daten; bei ok: false lädt das Werkzeug inhalt unter name herunter.
  async function gibFrei(mappe, daten, opt) {
    opt = opt || {};
    var zeit = new Date(), d = mitFreigabe(daten, { zeit: zeit, von: opt.von, werkzeug: opt.werkzeug });
    var format = opt.format || d.format, name = dateiname(format, zeit, opt.von, d.projekt), inhalt = opt.text ? opt.text(d) : JSON.stringify(d, null, 1) + '\n';
    var r = await schreibe(mappe, name, inhalt);
    r.name = r.ok ? r.pfad.split('/').pop() : name; r.inhalt = inhalt; r.daten = d;
    return r;
  }

  var api = { FORMATE: FORMATE, ORDNER: ORDNER, stempel: stempel, kuerzel: kuerzel, dateiName: dateiName, dateiname: dateiname, standortText: standortText, mitFreigabe: mitFreigabe, eintrag: eintrag, ordne: ordne, neueste: neueste, massgeblich: massgeblich, wann: wann,
    kann: kann, waehle: waehle, ausDateien: ausDateien, gemerkt: gemerkt, oeffne: oeffne, lies: lies, schreibe: schreibe, legeAb: legeAb, arbeitsdateien: arbeitsdateien, ohneAenderung: ohneAenderung, gibFrei: gibFrei, merke: merke, vergiss: vergiss, kuerzelLesen: kuerzelLesen, kuerzelSetzen: kuerzelSetzen };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PZMAPPE = api;
})(typeof window !== 'undefined' ? window : globalThis);
