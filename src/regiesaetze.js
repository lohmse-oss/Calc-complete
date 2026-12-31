/* Regiesätze je Rolle und Tagesart für die Angebotsunterlage (ENTSCHEIDUNGEN Nr. 109). Reine Rechnung auf dem Ergebnis des Kerns.
 *
 * Eigenes Personal: Kosten je Einsatzstunde ohne Schichtzuschlag + Grundlohn × Zuschlag der Tagesart (mit Arbeitgeberanteil, der
 * steuerfreie Teil nach § 3b EStG in Deutschland ohne, außer Unfallversicherung), darauf Gemeinkostenzuschlag und Zuschläge des
 * Personals wie bei Abrufstunden (Nr. 24). Bezahlte Abwesenheit wie in der Kalkulation. Fremdpersonal: Stundensatz × (1 + Zuschlag).
 * Indirektes Personal: Kosten je Stelle ÷ produktive Stunden, ohne Gemeinkostenzuschlag.
 * Überstunde: Der Überstundenzuschlag kommt zum Zuschlag der Tagesart hinzu. Fehlt ein Zuschlagssatz, ist der Regiesatz null.
 *
 *   tabelle(P, R, jahr) → { zeilen: [{ id, name, art, normal: { werktag, nacht, samstag, sonntag, feiertag }, ueber: { … } }], fehlt: [Tagesart], ueberstunden }
 *                         jahr = Jahr oder 'lz' (Mittel der Laufzeit nach Monaten)
 */
(function (root) {
  'use strict';
  var K = root.PZKALK || (typeof require !== 'undefined' ? require('./kalk-kern.js') : null);
  var TAGESARTEN = [['werktag', 'Mo–Fr'], ['nacht', 'Mo–Fr Nacht'], ['samstag', 'Samstag'], ['sonntag', 'Sonntag'], ['feiertag', 'Feiertag']];
  var FREI = { nacht: 0.25, sonntag: 0.5, feiertag: 1.25 }, FREI_GRENZE = 25, UEBERSTUNDEN = 0.25;   // Höchstsätze § 3b EStG, Grundlohn bis 25 €/h beitragsfrei

  function ok(v) { return typeof v === 'number' && isFinite(v); }
  function num(v) { return ok(v) ? v : 0; }
  function deutsch(P) { var l = (P.zuschlagswerk || {}).land || (P.kalender || {}).land; return !l || String(l).toUpperCase() === 'DE'; }
  // Zuschlag der Tagesart: Zahl oder null, wenn er nicht angegeben ist
  function satzVon(S, art) { if (art === 'werktag') return 0; return S && ok(S[art]) ? S[art] : null; }
  function jeArt(f) { var o = {}; TAGESARTEN.forEach(function (t) { o[t[0]] = f(t[0]); }); return o; }

  // Kosten je Stunde als Funktion (Tagesart, Überstundenzuschlag)
  function eigen(c, x, j) {
    var L = c.P.lohn || {}, z = x.jahre[j], sv = num(L.svAG), svFrei = Math.max(0, sv - num(L.uvAG)), basis = z.agLohnStunde - z.schichtzuschlag * (1 + sv) + num(z.svErsparnis);
    return function (art, ue) {
      var s = satzVon(c.saetze, art); if (s === null) return null;
      var frei = c.de ? Math.min(s, num(FREI[art])) : 0;
      return (basis + z.grundlohn * (s + ue) * (1 + sv) - Math.min(z.grundlohn, FREI_GRENZE) * frei * svFrei) * (1 + num(z.pausenQuote)) * (1 + c.gk);
    };
  }
  function fremd(c, x, j) {
    var f = (c.P.personal || []).filter(function (y) { return y.id === x.id; })[0] || {}, S = (f.abrechnung || {}).zuschlaege;
    return function (art, ue) { var s = satzVon(S, art); return s === null ? null : x.stundensatz[j] * (1 + s + ue); };
  }
  function indirekt(c, x, j) {
    var z = x.jahre[j], kal = c.R.kalender[j], sv = num((c.P.lohn || {}).svAG), k = c.P.kalender || {}, h = num((k.overhead || {}).stundenTag) || num(k.stundenTag) || 8;   // eigener Kalender wie beim Implementierungsteam
    var std = K.overheadTage(c.P, kal) * h, grund = std > 0 ? z.gehalt / ((kal.tage - kal.wochenende) * h) : 0;
    return function (art, ue) { var s = satzVon(c.saetze, art); return s === null || !(std > 0) ? null : z.jeFte / (1 + num(z.vertretung)) / std + grund * (s + ue) * (1 + sv); };
  }
  var KOSTEN = { personal: eigen, fremdpersonal: fremd, overhead: indirekt };

  // Mittel über die Jahre nach Monaten; ein Jahr ohne Satz macht den Wert zu null
  function mittel(c, x, art, ue) {
    var s = 0, m = 0, leer = false;
    c.jahre.forEach(function (j) {
      var k = KOSTEN[x.typ](c, x, j)(art, ue); if (k === null) { leer = true; return; }
      s += K.zuschlag(k, K.saetze(c.P, x.block, j, x.saetze)).umsatzMitV * c.R.monate[j]; m += c.R.monate[j];
    });
    return leer || !m ? null : s / m;
  }
  function zeile(c, x) {
    return { id: x.id, name: x.name || x.id, art: x.typ, normal: jeArt(function (a) { return mittel(c, x, a, 0); }), ueber: jeArt(function (a) { return mittel(c, x, a, c.ue); }) };
  }
  function tabelle(P0, R, jahr) {
    var P = K.wirksam(P0, R.jahre), AB = P.abruf || {}, G = R.ueberleitung.abrufGemeinkosten || {};
    var c = { P: P, R: R, jahre: jahr === 'lz' || jahr === undefined ? R.jahre : [+jahr], saetze: (P.zuschlagswerk || {}).saetze, de: deutsch(P), gk: num(G.satz), ue: ok(AB.ueberstunden) ? AB.ueberstunden : UEBERSTUNDEN };
    var Z = R.personal.concat(R.overhead).map(function (x) { return zeile(c, x); });
    return { zeilen: Z, ueberstunden: c.ue, fehlt: TAGESARTEN.filter(function (t) { return Z.some(function (z) { return z.normal[t[0]] === null; }); }).map(function (t) { return t[1]; }) };
  }

  var API = { TAGESARTEN: TAGESARTEN, UEBERSTUNDEN: UEBERSTUNDEN, tabelle: tabelle };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PZKALKRS = API;
})(typeof window !== 'undefined' ? window : this);
