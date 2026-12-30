/* Varianten, eingefrorene Stände und Richtwerte der Kalkulation (KONZEPT-RECHENKERN.md 5.7, ENTSCHEIDUNGEN Nr. 12 und 13).
 * Reine Funktionen ohne Oberfläche; Browser: window.PZKALKV (lädt nach window.PZKALK), Node: require.
 *
 *   diff(a, b), anwenden(a, patch)    Änderungen zwischen zwei Projektständen als JSON-Patch, Format wie src/delta.js im Prozessplaner
 *   unterschiede(a, b)                lesbare Liste der geänderten Eingaben: [{ pfad, alt, neu }]
 *   fachlich(a, b)                    dieselbe Liste für Menschen: ohne Verwaltungsfelder und Rechenreste, Jahre je Feld in einer Zeile
 *   kennzahlen(R)                     Kennzahlen eines Ergebnisses von rechne() für Vergleich, Stand und Richtwerte
 *   variante(basis, name, aenderung)  Variante als Änderung gegenüber der Basis; aenderung = geändertes Projekt oder function (P) { … }
 *   projektDerVariante(basis, v)      Projekt einer Variante (Basis + Patch)
 *   vergleiche(basis, varianten, o)   Basis und Varianten nebeneinander, Abweichung zur Basis, geänderte Eingaben
 *   friere(P, meta, o)                eingefrorener Stand: Kopie der Eingaben, Kennzahlen, Prüfsumme, Datum, Bearbeiter, Stammdatenstand
 *   pruefeStand(stand)                Eingaben unverändert (Prüfsumme)? Rechnet der heutige Kern dieselben Zahlen?
 *   vergleicheStaende(a, b)           geänderte Eingaben und Kennzahlen zwischen zwei Ständen
 *   freigeben(stand, f)               Freigabe eines Stands nach vier Augen: Stand unverändert und gleich gerechnet, freigebende Person ≠
 *                                     Bearbeiter, Rolle reicht für die Stufe der Überleitung, „gesperrt“ nie → { ok, fehler, stand }
 *   freigabeGueltig(stand)            Freigabe vorhanden und Prüfsumme unverändert
 *   exportDaten(quelle)               Daten für ein Preisblatt mit Vermerk: aus einem Stand oder als „Entwurf“ aus dem Arbeitsstand (Nr. 13)
 *   richtwerte(k, historie)           Min/Median/Max früherer Angebote; Abweichungen als Hinweis
 *
 * Varianten und Stände liegen in der Projektakte unter P.varianten und P.staende; beide Felder gehören nicht zu den Eingaben einer Rechnung.
 */
(function (root) {
  'use strict';
  var eigen = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  var K = root.PZKALK || (typeof require !== 'undefined' ? require('./kalk-kern.js') : null);
  var AN = root.PZKALKAN || (typeof require !== 'undefined' ? require('./annahmen.js') : null);
  var VERWALTUNG = ['varianten', 'staende', 'ergebnis', 'pruefvermerke', 'preisuntergrenze'];

  var KENNZAHLEN = [
    { id: 'laufzeitumsatz', label: 'Laufzeitumsatz', einheit: '€' },
    { id: 'walkaway', label: 'Laufzeitumsatz Walkaway (Preis ohne Verhandlungsaufschlag)', einheit: '€' },
    { id: 'selbstkosten', label: 'Selbstkosten', einheit: '€' },
    { id: 'ebita', label: 'EBITA', einheit: '€' },
    { id: 'marge', label: 'EBITA-Marge', einheit: '%' },
    { id: 'umlagenQuote', label: 'Umlagen vom Umsatz', einheit: '%' },
    { id: 'personalanteil', label: 'Personalanteil der Selbstkosten', einheit: '%' },
    { id: 'fte', label: 'FTE im Mittel der Laufzeit', einheit: 'FTE' },
    { id: 'umsatzJeFte', label: 'Umsatz je FTE und Jahr', einheit: '€' }
  ];
  var RICHTWERTE = ['marge', 'umlagenQuote', 'personalanteil', 'umsatzJeFte'];

  function istObj(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }
  function mitId(a) {
    if (!Array.isArray(a) || !a.every(function (x) { return istObj(x) && (typeof x.id === 'string' || typeof x.id === 'number') && x.id !== ''; })) return false;
    var s = {}; return a.every(function (x) { if (s[x.id]) return false; s[x.id] = 1; return true; });
  }
  function gleich(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function copy(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  function sum(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s; }
  function zahl(v) { return typeof v === 'number' && isFinite(v); }
  function pct(v) { return (v * 100).toFixed(1).replace('.', ',') + ' %'; }
  function eingaben(P) { var o = {}; Object.keys(P || {}).forEach(function (k) { if (VERWALTUNG.indexOf(k) < 0) o[k] = P[k]; }); return copy(o); }

  // ───────────── Änderungen (Format wie Prozessplaner src/delta.js) ─────────────
  function diff(a, b) {
    if (gleich(a, b)) return null;
    if (istObj(a) && istObj(b)) {
      var o = { t: 'o', set: {}, del: [] }, n = 0;
      Object.keys(b).forEach(function (k) { if (!eigen(a, k)) { o.set[k] = { t: 'v', v: copy(b[k]) }; n++; } else { var d = diff(a[k], b[k]); if (d) { o.set[k] = d; n++; } } });
      Object.keys(a).forEach(function (k) { if (!eigen(b, k)) { o.del.push(k); n++; } });
      if (!o.del.length) delete o.del;
      return n ? o : null;
    }
    if (mitId(a) && mitId(b)) {
      var am = {}, bm = {}, p = { t: 'l', chg: {}, add: [], del: [], ord: null };
      a.forEach(function (x) { am[x.id] = x; });
      b.forEach(function (x) { bm[x.id] = 1; if (am[x.id]) { var d = diff(am[x.id], x); if (d) p.chg[x.id] = d; } else p.add.push(copy(x)); });
      a.forEach(function (x) { if (!bm[x.id]) p.del.push(x.id); });
      var ordA = a.filter(function (x) { return bm[x.id]; }).map(function (x) { return x.id; }), ordB = b.filter(function (x) { return am[x.id]; }).map(function (x) { return x.id; });
      if (!gleich(ordA, ordB) || (p.add.length && !gleich(b.map(function (x) { return x.id; }), ordB.concat(p.add.map(function (x) { return x.id; }))))) p.ord = b.map(function (x) { return x.id; });
      return p;
    }
    return { t: 'v', v: copy(b) };
  }
  function anwenden(a, p) {
    if (!p) return copy(a);
    if (p.t === 'v') return copy(p.v);
    if (p.t === 'o') {
      var o = istObj(a) ? copy(a) : {};
      Object.keys(p.set || {}).forEach(function (k) { o[k] = anwenden(o[k], p.set[k]); });
      (p.del || []).forEach(function (k) { delete o[k]; });
      return o;
    }
    if (p.t === 'l') {
      var del = {}, m = {}; (p.del || []).forEach(function (id) { del[id] = 1; });
      var out = (Array.isArray(a) ? a : []).filter(function (x) { return !del[x.id]; }).map(function (x) { return p.chg && p.chg[x.id] ? anwenden(x, p.chg[x.id]) : copy(x); });
      (p.add || []).forEach(function (x) { out.push(copy(x)); });
      if (p.ord) { out.forEach(function (x) { m[x.id] = x; }); out = p.ord.map(function (id) { return m[id]; }).filter(Boolean); }
      return out;
    }
    return copy(a);
  }

  // Lesbare Unterschiede: Pfade wie „preise[pb1].mengen.2029“; Listen mit Kennung werden je Kennung verglichen
  function unterschiede(a, b, pfad, out) {
    out = out || []; pfad = pfad || '';
    if (gleich(a, b)) return out;
    if (istObj(a) && istObj(b)) {
      var ks = Object.keys(a).concat(Object.keys(b).filter(function (k) { return !eigen(a, k); }));
      ks.forEach(function (k) { if (!pfad && VERWALTUNG.indexOf(k) >= 0) return; unterschiede(a[k], b[k], pfad ? pfad + '.' + k : k, out); });
      return out;
    }
    if (mitId(a) && mitId(b)) {
      var am = {}, bm = {};
      a.forEach(function (x) { am[x.id] = x; }); b.forEach(function (x) { bm[x.id] = x; });
      a.forEach(function (x) { var q = pfad + '[' + x.id + ']'; if (bm[x.id]) unterschiede(x, bm[x.id], q, out); else out.push({ pfad: q, alt: copy(x), neu: undefined }); });
      b.forEach(function (x) { if (!am[x.id]) out.push({ pfad: pfad + '[' + x.id + ']', alt: undefined, neu: copy(x) }); });
      return out;
    }
    out.push({ pfad: pfad, alt: copy(a), neu: copy(b) });
    return out;
  }

  // Rechenreste: Aus Stunden abgeleitete Gewichte und FTE unterscheiden sich nach jeder Übernahme in späten Stellen. Von Hand
  // eingegebene Werte haben höchstens sechs Nachkommastellen; zwischen ihnen zählt jeder Unterschied
  function krumm(v) { return Math.abs(v - Math.round(v * 1e6) / 1e6) > 1e-12 * Math.max(1, Math.abs(v)); }
  function rauschen(a, b) {
    if (zahl(a) && zahl(b)) { var d = Math.abs(a - b), g = Math.max(Math.abs(a), Math.abs(b)); return d <= 1e-9 * g || (d <= 1e-5 * g && (krumm(a) || krumm(b))); }
    if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every(function (x, i) { return rauschen(x, b[i]); });
    if (!istObj(a) || !istObj(b)) return gleich(a, b);
    return Object.keys(Object.assign({}, a, b)).every(function (k) { return eigen(a, k) && eigen(b, k) && rauschen(a[k], b[k]); });
  }
  // Felder, die nur der Abgleich mit den Werkzeugen braucht
  var TECHNISCH = /^(abgleich|uebersteuert|quellen|quelleFte|quelleStunden|funktionPzt|schichtmodellName|ffzTyp|lp|lpStandort|pzt|ls|kennung)$/;
  function teileVonPfad(pfad) {
    var T = [], re = /\[([^\]]+)\]|([^.[\]]+)/g, m;
    while ((m = re.exec(pfad))) T.push(m[1] !== undefined ? { k: m[1], id: true } : { k: m[2] });
    return T;
  }
  function eintragAn(P, T) {
    var x = P;
    for (var i = 0; i < T.length && T[i].id !== true; i++) x = (x || {})[T[i].k];
    return i < T.length && Array.isArray(x) ? x.filter(function (y) { return String(y.id) === T[i].k; })[0] : undefined;
  }
  // Fachliche Änderungen (Nr. 98): ohne Verwaltungsfelder und Rechenreste, die Jahre eines Felds in einer Zeile
  //   → [{ art: 'neu' | 'weg' | 'wert', teile: [{ k, id }], eintrag, alt, neu, jahre }]; mit jahre sind alt und neu je Jahr
  function fachlich(a, b) {
    var out = [], je = {};
    unterschiede(a, b).forEach(function (u) {
      var T = teileVonPfad(u.pfad), letzter = T[T.length - 1] || { k: '' };
      if (T.some(function (t) { return !t.id && TECHNISCH.test(t.k); }) || rauschen(u.alt, u.neu)) return;
      var e = { art: !letzter.id ? 'wert' : u.alt === undefined ? 'neu' : 'weg', teile: T, eintrag: eintragAn(b, T) || eintragAn(a, T), alt: u.alt, neu: u.neu };
      var pos = -1; T.forEach(function (t, i) { if (!t.id && i > 0 && /^(19|20)\d\d$/.test(t.k)) pos = i; });
      if (pos < 0) { out.push(e); return; }
      var j = T[pos].k, key = JSON.stringify(T.filter(function (t, i) { return i !== pos; })), z = je[key];
      if (!z) { z = je[key] = Object.assign(e, { teile: JSON.parse(key), alt: {}, neu: {}, jahre: [] }); out.push(z); }
      z.jahre.push(j); z.alt[j] = u.alt; z.neu[j] = u.neu;
    });
    return out;
  }

  // ───────────── Kennzahlen ─────────────
  function kennzahlen(R) {
    if (!R || R.gesperrt) return { gesperrt: true, fehler: R ? R.fehler : ['kein Ergebnis'] };
    var jahre = R.jahre, kosten = 0, umlagen = R.ueberleitung.umlagen, risiko = 0, pers = 0, fteSumme = 0;
    jahre.forEach(function (j) {
      K.BLOECKE.forEach(function (b) { var B = R.bloecke[b][j]; kosten += B.kosten; risiko += B.risiko; if (b === 'personal' || b === 'fremdpersonal') pers += B.kosten; });
      var op = R.ueberleitung.optionen && R.ueberleitung.optionen.jeJahr[j];   // Optionen stehen getrennt (Nr. 92)
      if (op) { kosten -= op.kosten; risiko -= op.risiko; pers -= (op.bloecke.personal || 0) + (op.bloecke.fremdpersonal || 0); }
      var fte = 0, h = R.kalender[j].prodStunden * R.monate[j] / 12;
      R.personal.forEach(function (f) { fte += f.typ === 'fremdpersonal' ? (h ? f.ressource[j] / h : 0) : f.ressource[j]; });
      R.overhead.forEach(function (f) { fte += f.ressource[j]; });
      fteSumme += fte * R.monate[j];
    });
    var lzu = R.laufzeitumsatz.angebot, fte = R.laufzeitMonate ? fteSumme / R.laufzeitMonate : 0, preise = {}, preiseW = {};
    R.kostentraeger.forEach(function (p) { preise[p.id] = p.preis; preiseW[p.id] = p.preisWalkaway; });
    return { laufzeitumsatz: lzu, walkaway: R.laufzeitumsatz.walkaway, selbstkosten: kosten, ebita: R.ueberleitung.ebita, marge: R.ueberleitung.marge, gpMarge: R.ueberleitung.gpMarge, gpMargeWalkaway: R.ueberleitung.gpMargeWalkaway,
      risiko: risiko, umlagen: umlagen, umlagenQuote: lzu ? umlagen / lzu : null, personalanteil: kosten ? pers / kosten : null, fte: fte,
      umsatzJeFte: fte && R.laufzeitMonate ? lzu / (R.laufzeitMonate / 12) / fte : null, freigabe: R.ueberleitung.freigabe.stufe,
      roteZeilen: R.ueberleitung.zeilen.filter(function (z) { return z.ampel === 'rot'; }).length, preise: preise, preiseWalkaway: preiseW };
  }
  function abweichung(a, b) {
    var o = {};
    KENNZAHLEN.forEach(function (d) {
      var x = a[d.id], y = b[d.id];
      o[d.id] = zahl(x) && zahl(y) ? { basis: x, wert: y, differenz: y - x, relativ: x ? (y - x) / Math.abs(x) : null } : { basis: x, wert: y, differenz: null, relativ: null };
    });
    var pr = {};
    Object.keys(a.preise || {}).concat(Object.keys(b.preise || {})).forEach(function (id) {
      var x = (a.preise || {})[id], y = (b.preise || {})[id];
      pr[id] = { basis: x, wert: y, differenz: zahl(x) && zahl(y) ? y - x : null };
    });
    o.preise = pr;
    return o;
  }

  // ───────────── Varianten ─────────────
  function variante(basis, name, aenderung) {
    var B = eingaben(basis), N;
    if (typeof aenderung === 'function') { var c = copy(B), r = aenderung(c); N = eingaben(r === undefined ? c : r); }
    else N = eingaben(aenderung);
    return { name: name, patch: diff(B, N) };
  }
  function projektDerVariante(basis, v) { return anwenden(eingaben(basis), v.patch); }
  function vergleiche(basis, varianten, o) {
    var B = eingaben(basis), kb = kennzahlen(K.rechne(B, o));
    var spalten = [{ name: 'Basis', kennzahlen: kb, abweichung: null, aenderungen: [] }];
    (varianten || basis.varianten || []).forEach(function (v) {
      var P = projektDerVariante(B, v), k = kennzahlen(K.rechne(P, o));
      spalten.push({ name: v.name, kennzahlen: k, abweichung: kb.gesperrt || k.gesperrt ? null : abweichung(kb, k), aenderungen: unterschiede(B, P) });
    });
    var zeilen = KENNZAHLEN.map(function (d) { return { id: d.id, label: d.label, einheit: d.einheit, werte: spalten.map(function (s) { return s.kennzahlen[d.id]; }) }; });
    return { spalten: spalten, zeilen: zeilen };
  }

  // ───────────── Stände ─────────────
  // Prüfsumme über die Eingaben mit sortierten Schlüsseln (zwei FNV-1a-Läufe, 16 Hex-Stellen): erkennt jede spätere Änderung
  function kanonisch(x) {
    if (Array.isArray(x)) return '[' + x.map(kanonisch).join(',') + ']';
    if (istObj(x)) return '{' + Object.keys(x).sort().filter(function (k) { return x[k] !== undefined; }).map(function (k) { return JSON.stringify(k) + ':' + kanonisch(x[k]); }).join(',') + '}';
    return JSON.stringify(x === undefined ? null : x);
  }
  function pruefsumme(x) {
    var s = kanonisch(x), h1 = 0x811c9dc5, h2 = 0x050c5d1f;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      h1 ^= c; h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 ^= c; h2 = Math.imul(h2, 0x01000193) >>> 0; h2 = (h2 ^ (h2 >>> 13)) >>> 0;
    }
    return ('0000000' + h1.toString(16)).slice(-8) + ('0000000' + h2.toString(16)).slice(-8);
  }
  // meta = { titel, datum (JJJJ-MM-TT, Vorgabe heute), bearbeiter, stammdaten (Stand der Stammdaten), id, freigabepunkte: { offen: [Text], begruendet: [{ text, grund, von }] } }; o = { excel }
  function friere(P, meta, o) {
    meta = meta || {}; o = o || {};
    var E = eingaben(P), R = K.rechne(E, o);
    if (R.gesperrt) return { gesperrt: true, fehler: R.fehler };
    var datum = meta.datum || new Date().toISOString().slice(0, 10), summe = pruefsumme(E);
    var fg = R.ueberleitung.freigabe, offen = offenePunkte(meta);
    return { id: meta.id || 'stand-' + datum + '-' + summe.slice(0, 6), titel: meta.titel || '', datum: datum, bearbeiter: meta.bearbeiter || '',
      stammdaten: meta.stammdaten || P.stammdatenStand || '', excel: !!o.excel, eingaben: E, pruefsumme: summe, kennzahlen: kennzahlen(R),
      stufe: offen.length && fg.stufe === 'regulaer' ? 'pruefen' : fg.stufe, grund: fg.grund, freigabepunkte: meta.freigabepunkte ? copy(meta.freigabepunkte) : undefined };
  }
  // Offene Punkte der Freigabe (Nr. 97): Preis unter der Preisuntergrenze, neuer Stand eines Werkzeugs nicht übernommen
  function offenePunkte(x) { return (x && x.freigabepunkte && x.freigabepunkte.offen) || []; }

  // ───────────── Freigabe (vier Augen, Nr. 28) ─────────────
  // Freigegeben wird ein eingefrorener Stand, nie der Arbeitsstand. Die Stufe kommt aus der Überleitung (Nr. 11): regulär genügt eine
  // zweite Person aus der Kalkulation, Preise unter der Kalkulation brauchen die Vertriebsleitung bzw. die Geschäftsführung; „gesperrt“
  // gibt niemand frei. Die Freigabe trägt die Prüfsumme; ändert sich der Stand danach, gilt sie nicht mehr.
  var ROLLEN = ['kalkulation', 'vertriebsleitung', 'geschaeftsfuehrung'];
  var ROLLE_LABEL = { kalkulation: 'Kalkulation', vertriebsleitung: 'Vertriebsleitung', geschaeftsfuehrung: 'Geschäftsführung' };
  var MINDESTROLLE = { regulaer: 'kalkulation', pruefen: 'kalkulation', vertriebsleitung: 'vertriebsleitung', geschaeftsfuehrung: 'geschaeftsfuehrung' };
  function person(x) { return String(x || '').trim().toLowerCase().replace(/\s+/g, ' '); }
  // f = { durch, rolle, datum (JJJJ-MM-TT, Vorgabe heute), kommentar, annahmen (Entscheidung zu nicht bestätigten Startwerten, Nr. 69), begruendung (zu offenen Punkten der Freigabe, Nr. 97) }
  function rollePruefen(stand, stufe, rolle, fehler) {
    if (ROLLEN.indexOf(rolle) < 0) fehler.push('Rolle „' + (rolle || '') + '“ unbekannt (' + ROLLEN.join(', ') + ')');
    else if (MINDESTROLLE[stufe] && ROLLEN.indexOf(rolle) < ROLLEN.indexOf(MINDESTROLLE[stufe])) fehler.push('Stufe ' + stufe + ' braucht mindestens die ' + ROLLE_LABEL[MINDESTROLLE[stufe]] + ' (' + (stand.grund || '') + ')');
  }
  function annahmenEntscheid(stand, text, fehler) {
    var an = offeneAnnahmen(stand), t = String(text || '').trim();
    if (an.length && !t) fehler.push('Nicht bestätigte Planungsannahmen (' + an.map(function (a) { return a.label; }).join(', ') + '): Entscheidung dazu angeben');
    return an.length ? t : '';
  }
  function punkteEntscheid(stand, text, fehler) {
    var L = offenePunkte(stand), t = String(text || '').trim();
    if (L.length && !t) fehler.push('Zu prüfen (' + L.join('; ') + '): Begründung angeben');
    return L.length ? t : '';
  }
  function offeneAnnahmen(stand) { return stand.excel ? [] : AN.offene(stand.eingaben); }
  function freigeben(stand, f) {
    f = f || {}; var fehler = [];
    if (!stand || !stand.eingaben || !stand.pruefsumme) return { ok: false, fehler: ['Kein eingefrorener Stand: freigegeben wird nur ein Stand, nicht der Arbeitsstand'] };
    var p = pruefeStand(stand), stufe = stand.stufe || (K.rechne(stand.eingaben, { excel: stand.excel }).ueberleitung || { freigabe: { stufe: 'gesperrt' } }).freigabe.stufe;
    if (stand.freigabe && freigabeGueltig(stand)) fehler.push('Der Stand ist bereits freigegeben (' + stand.freigabe.durch + ', ' + stand.freigabe.datum + ')');
    if (!p.unveraendert) fehler.push('Die Eingaben des Stands wurden nach dem Einfrieren verändert (Prüfsumme stimmt nicht)');
    else if (!p.gleichesErgebnis) fehler.push('Der Kern rechnet heute andere Zahlen als beim Einfrieren: ' + p.abweichungen.join('; ') + '. Stand neu einfrieren');
    if (stufe === 'gesperrt') fehler.push('Freigabe gesperrt: ' + (stand.grund || 'rote Zeilen in der Überleitung'));
    if (!person(f.durch)) fehler.push('Wer freigibt, fehlt');
    else if (!person(stand.bearbeiter)) fehler.push('Der Stand nennt keinen Bearbeiter; ohne ihn ist das Vier-Augen-Prinzip nicht prüfbar');
    else if (person(f.durch) === person(stand.bearbeiter)) fehler.push('Vier Augen: ' + String(f.durch).trim().replace(/\s+/g, ' ') + ' hat den Stand bearbeitet und kann ihn nicht selbst freigeben');
    rollePruefen(stand, stufe, f.rolle, fehler);
    var entscheid = annahmenEntscheid(stand, f.annahmen, fehler), punkte = punkteEntscheid(stand, f.begruendung, fehler);
    if (fehler.length) return { ok: false, fehler: fehler, stufe: stufe };
    var neu = copy(stand);
    neu.freigabe = { durch: String(f.durch).trim(), rolle: f.rolle, datum: f.datum || new Date().toISOString().slice(0, 10), stufe: stufe, pruefsumme: stand.pruefsumme, kommentar: f.kommentar || '' };
    if (entscheid) neu.freigabe.annahmen = entscheid;
    if (punkte) neu.freigabe.begruendung = punkte;
    return { ok: true, fehler: [], stufe: stufe, stand: neu };
  }
  function freigabeGueltig(stand) {
    return !!(stand && stand.freigabe && stand.freigabe.pruefsumme === stand.pruefsumme && pruefsumme(stand.eingaben) === stand.pruefsumme);
  }
  function pruefeStand(stand) {
    var unveraendert = pruefsumme(stand.eingaben) === stand.pruefsumme, k = kennzahlen(K.rechne(stand.eingaben, { excel: stand.excel })), abw = [];
    if (k.gesperrt) return { unveraendert: unveraendert, gleichesErgebnis: false, abweichungen: k.fehler };
    ['laufzeitumsatz', 'walkaway', 'selbstkosten', 'ebita'].forEach(function (id) {
      if (Math.abs(k[id] - stand.kennzahlen[id]) > 0.01) abw.push(id + ': eingefroren ' + stand.kennzahlen[id].toFixed(2) + ', heute ' + k[id].toFixed(2));
    });
    Object.keys(stand.kennzahlen.preise).forEach(function (id) {
      var a = stand.kennzahlen.preise[id], b = k.preise[id];
      if (a !== b && !(zahl(a) && zahl(b) && Math.abs(a - b) < 0.005)) abw.push('Preis ' + id + ': eingefroren ' + a + ', heute ' + b);
    });
    return { unveraendert: unveraendert, gleichesErgebnis: !abw.length, abweichungen: abw };
  }
  function vergleicheStaende(a, b) {
    return { von: { id: a.id, titel: a.titel, datum: a.datum }, nach: { id: b.id, titel: b.titel, datum: b.datum },
      eingaben: unterschiede(a.eingaben, b.eingaben), kennzahlen: abweichung(a.kennzahlen, b.kennzahlen) };
  }

  // Daten für ein Preisblatt (Nr. 13): aus einem eingefrorenen Stand mit Vermerk des Stands, aus dem Arbeitsstand mit Vermerk „Entwurf“
  function exportDaten(quelle) {
    var stand = quelle && quelle.pruefsumme && quelle.eingaben ? quelle : null, R, vermerk;
    if (stand) {
      if (pruefsumme(stand.eingaben) !== stand.pruefsumme) return { gesperrt: true, fehler: ['Stand ' + (stand.titel || stand.id) + ': Eingaben wurden nach dem Einfrieren verändert (Prüfsumme stimmt nicht)'] };
      R = K.rechne(stand.eingaben, { excel: stand.excel });
      vermerk = 'Stand ' + (stand.titel ? '„' + stand.titel + '“ ' : '') + 'vom ' + stand.datum + (stand.bearbeiter ? ', ' + stand.bearbeiter : '')
        + (freigabeGueltig(stand) ? '; freigegeben von ' + stand.freigabe.durch + ' (' + ROLLE_LABEL[stand.freigabe.rolle] + ') am ' + stand.freigabe.datum : '');
    } else { R = K.rechne(eingaben(quelle)); vermerk = 'Entwurf'; }
    if (R.gesperrt) return { gesperrt: true, fehler: R.fehler };
    return { vermerk: vermerk, entwurf: !stand, freigegeben: !!stand && freigabeGueltig(stand), freigabeDurch: stand && freigabeGueltig(stand) ? copy(stand.freigabe) : null,
      stand: stand ? { id: stand.id, titel: stand.titel, datum: stand.datum, bearbeiter: stand.bearbeiter, stammdaten: stand.stammdaten, pruefsumme: stand.pruefsumme } : null,
      preise: R.kostentraeger.map(function (p) {
        return { id: p.id, name: p.name, einheit: p.einheit, art: p.art, status: p.status, los: p.los, imLaufzeitumsatz: p.imLaufzeitumsatz, preise: p.preise, mengen: p.mengen, baender: p.baender, staffel: p.staffel };
      }),
      cbd: R.cbd, laufzeitumsatz: R.laufzeitumsatz, freigabe: R.ueberleitung.freigabe };
  }

  // ───────────── Richtwerte ─────────────
  // historie = Kennzahlen früherer Angebote (z. B. aus eingefrorenen Ständen). Ab drei Werten je Kennzahl: Min/Median/Max und Lage
  function median(v) { var s = v.slice().sort(function (a, b) { return a - b; }), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; }
  function richtwerte(k, historie) {
    var werte = [], hinweise = [];
    RICHTWERTE.forEach(function (id) {
      var d = KENNZAHLEN.filter(function (x) { return x.id === id; })[0], v = (historie || []).map(function (h) { return (h && h.kennzahlen ? h.kennzahlen : h || {})[id]; }).filter(zahl);
      if (v.length < 3 || !zahl(k[id])) { werte.push({ id: id, label: d.label, wert: k[id], anzahl: v.length, lage: null }); return; }
      var mn = Math.min.apply(null, v), mx = Math.max.apply(null, v), md = median(v), lage = k[id] < mn ? 'unter' : (k[id] > mx ? 'ueber' : 'innerhalb');
      werte.push({ id: id, label: d.label, wert: k[id], anzahl: v.length, min: mn, median: md, max: mx, lage: lage });
      if (lage !== 'innerhalb') {
        var f = d.einheit === '%' ? pct : function (x) { return Math.round(x).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' €'; };
        hinweise.push(d.label + ' ' + f(k[id]) + ' liegt ' + (lage === 'unter' ? 'unter' : 'über') + ' dem Bereich früherer Angebote (' + f(mn) + ' bis ' + f(mx) + ', Median ' + f(md) + ', ' + v.length + ' Angebote)');
      }
    });
    return { werte: werte, hinweise: hinweise };
  }

  var API = { diff: diff, anwenden: anwenden, unterschiede: unterschiede, fachlich: fachlich, rauschen: rauschen, kennzahlen: kennzahlen, abweichung: abweichung, variante: variante, projektDerVariante: projektDerVariante,
    vergleiche: vergleiche, pruefsumme: pruefsumme, friere: friere, pruefeStand: pruefeStand, vergleicheStaende: vergleicheStaende, exportDaten: exportDaten,
    richtwerte: richtwerte, freigeben: freigeben, offeneAnnahmen: offeneAnnahmen, offenePunkte: offenePunkte, freigabeGueltig: freigabeGueltig, KENNZAHLEN: KENNZAHLEN, RICHTWERTE: RICHTWERTE, ROLLEN: ROLLEN, ROLLE_LABEL: ROLLE_LABEL, MINDESTROLLE: MINDESTROLLE };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PZKALKV = API;
})(typeof window !== 'undefined' ? window : this);
