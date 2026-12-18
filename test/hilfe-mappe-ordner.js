/* Ersatzordner für Tests der Projektmappe (src/mappe.js): bildet den Teil des Ordnerzugriffs des Browsers nach, den der Baustein
   nutzt. In Node direkt aufrufbar; im Browser als Text einsetzbar ('window.fakeOrdner = ' + fakeOrdner.toString()).
   fakeOrdner(name, baum, opt): baum = { 'datei.json': 'Text' | { text, zeit }, unterordner: { … } },
   opt = { lesen, schreiben: 'granted' | 'prompt' | 'denied', ablehnen: true (Nachfrage wird abgelehnt) }.
   Zum Prüfen: ordner._lies('freigaben/x.json'), ordner._namen('freigaben'), ordner._fragen (Zahl der Nachfragen). */
function fakeOrdner(name, baum, opt) {
  opt = opt || {};
  function nf() { var e = new Error('nicht gefunden'); e.name = 'NotFoundError'; return e; }
  function datei(n, inhalt, zeit) {
    var st = { text: inhalt, zeit: zeit || Date.now() };
    return { kind: 'file', name: n, _st: st,
      getFile: async function () { var t = st.text; return { name: n, size: t.length, lastModified: st.zeit, text: async function () { return t; } }; },
      createWritable: async function () { var puf = ''; return { write: async function (x) { puf += x; }, close: async function () { st.text = puf; st.zeit = Date.now(); } }; } };
  }
  function ordner(n, inhalt) {
    var K = {};
    Object.keys(inhalt || {}).forEach(function (k) { var v = inhalt[k]; K[k] = typeof v === 'string' ? datei(k, v) : v && v.text !== undefined ? datei(k, v.text, v.zeit) : ordner(k, v); });
    var o = { kind: 'directory', name: n, _k: K, _fragen: 0, _rechte: { read: opt.lesen || 'granted', readwrite: opt.schreiben || 'prompt' },
      values: function () { var l = Object.keys(K).map(function (k) { return K[k]; }), i = 0, it = { next: async function () { return i < l.length ? { value: l[i++], done: false } : { value: undefined, done: true }; } }; it[Symbol.asyncIterator] = function () { return it; }; return it; },
      getDirectoryHandle: async function (k, o2) { if (K[k] && K[k].kind === 'directory') return K[k]; if (!K[k] && o2 && o2.create) { K[k] = ordner(k, {}); return K[k]; } throw nf(); },
      getFileHandle: async function (k, o2) { if (K[k] && K[k].kind === 'file') return K[k]; if (!K[k] && o2 && o2.create) { K[k] = datei(k, ''); return K[k]; } throw nf(); },
      queryPermission: async function (p) { return o._rechte[p.mode]; },
      requestPermission: async function (p) { o._fragen++; if (o._rechte[p.mode] === 'prompt') o._rechte[p.mode] = opt.ablehnen ? 'denied' : 'granted'; return o._rechte[p.mode]; },
      _lies: function (pfad) { var t = pfad.split('/'), x = o; for (var i = 0; i < t.length; i++) x = x && x._k ? x._k[t[i]] : null; return x && x._st ? x._st.text : null; },
      _namen: function (pfad) { var x = pfad ? o._k[pfad] : o; return x && x._k ? Object.keys(x._k) : []; },
      _lege: function (pfad, text, zeit) { var t = pfad.split('/'), x = o; for (var i = 0; i < t.length - 1; i++) { if (!x._k[t[i]]) x._k[t[i]] = ordner(t[i], {}); x = x._k[t[i]]; } x._k[t[t.length - 1]] = datei(t[t.length - 1], text, zeit); } };
    return o;
  }
  return ordner(name, baum);
}
if (typeof module !== 'undefined' && module.exports) module.exports = { fakeOrdner: fakeOrdner };
