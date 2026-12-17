/* Feiertage nach Jahr, Land und Region (Bundesland). Reine Rechenschicht, Browser: window.PZFT; Node: require. Läuft offline, ohne Datenquelle von außen.
 *   feiertage(land, region, jahr, o)   Liste { datum 'JJJJ-MM-TT', name, wt } (wt: 1 = Montag … 7 = Sonntag), nach Datum sortiert
 *   istFeiertag(land, region, datum, o) Name des Feiertags oder null
 *   werktage(land, region, jahr, o)     Anzahl Feiertage von Montag bis Freitag (Vorbild: Tabelle „Feiertage“ der Kalkulationsvorlage)
 *   regionen(land) / laender()          Auswahllisten; regionKey(land, text) wandelt Namen („Nordrhein Westfalen“) in den Schlüssel („NW“)
 *   registrieren(land, def)             weiteres Land oder eigene Regeln ergänzen: { name, regionen: {Schlüssel: Name}, regeln: [ … ] }
 * Regel: { n: Name, f: [Monat, Tag] | o: Tage ab Ostersonntag | bb: 1 (Buß- und Bettag), r: [Regionen] (leer = überall), ab: Jahr, bis: Jahr, g: 1 (nur in Teilen der Region) }.
 * Optionen o: gemeinde (Standard true) – Feiertage, die nur in Gemeinden mit bestimmter Konfession gelten (z. B. Mariä Himmelfahrt in Bayern), mitzählen.
 * Stand: Deutschland (16 Länder), Österreich und Frankreich (Festland). Weitere Länder werden mit registrieren() oder in der Regelliste ergänzt.
 */
(function (root) {
  'use strict';

  function utc(y, m, d) { return new Date(Date.UTC(y, m, d)); }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function key(d) { return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()); }
  function wochentag(d) { var w = d.getUTCDay(); return w === 0 ? 7 : w; }
  // Ostersonntag nach dem Gaußschen Verfahren (gregorianischer Kalender)
  function ostern(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
      h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
      mon = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return utc(y, mon - 1, day);
  }
  // Buß- und Bettag: der Mittwoch vor dem 23. November
  function bussUndBettag(y) { var d = utc(y, 10, 22); while (wochentag(d) !== 3) d = utc(y, 10, d.getUTCDate() - 1); return d; }

  var DE_REG = { BW: 'Baden-Württemberg', BY: 'Bayern', BE: 'Berlin', BB: 'Brandenburg', HB: 'Bremen', HH: 'Hamburg', HE: 'Hessen', MV: 'Mecklenburg-Vorpommern', NI: 'Niedersachsen', NW: 'Nordrhein-Westfalen', RP: 'Rheinland-Pfalz', SL: 'Saarland', SN: 'Sachsen', ST: 'Sachsen-Anhalt', SH: 'Schleswig-Holstein', TH: 'Thüringen' };
  var LAENDER = {
    DE: {
      name: 'Deutschland', regionen: DE_REG, regeln: [
        { n: 'Neujahr', f: [1, 1] },
        { n: 'Heilige Drei Könige', f: [1, 6], r: ['BW', 'BY', 'ST'] },
        { n: 'Internationaler Frauentag', f: [3, 8], r: ['BE'], ab: 2019 },
        { n: 'Internationaler Frauentag', f: [3, 8], r: ['MV'], ab: 2023 },
        { n: 'Karfreitag', o: -2 },
        { n: 'Ostersonntag', o: 0, r: ['BB'] },
        { n: 'Ostermontag', o: 1 },
        { n: 'Tag der Arbeit', f: [5, 1] },
        { n: 'Christi Himmelfahrt', o: 39 },
        { n: 'Pfingstsonntag', o: 49, r: ['BB'] },
        { n: 'Pfingstmontag', o: 50 },
        { n: 'Fronleichnam', o: 60, r: ['BW', 'BY', 'HE', 'NW', 'RP', 'SL'] },
        { n: 'Mariä Himmelfahrt', f: [8, 15], r: ['SL'] },
        { n: 'Mariä Himmelfahrt', f: [8, 15], r: ['BY'], g: 1 },
        { n: 'Weltkindertag', f: [9, 20], r: ['TH'], ab: 2019 },
        { n: 'Tag der Deutschen Einheit', f: [10, 3] },
        { n: 'Reformationstag', f: [10, 31], r: ['BB', 'MV', 'SN', 'ST', 'TH'] },
        { n: 'Reformationstag', f: [10, 31], r: ['HB', 'HH', 'NI', 'SH'], ab: 2018 },
        { n: 'Allerheiligen', f: [11, 1], r: ['BW', 'BY', 'NW', 'RP', 'SL'] },
        { n: 'Buß- und Bettag', bb: 1, r: ['SN'] },
        { n: '1. Weihnachtstag', f: [12, 25] },
        { n: '2. Weihnachtstag', f: [12, 26] }
      ]
    },
    AT: {
      name: 'Österreich', regionen: {}, regeln: [
        { n: 'Neujahr', f: [1, 1] }, { n: 'Heilige Drei Könige', f: [1, 6] }, { n: 'Ostersonntag', o: 0 }, { n: 'Ostermontag', o: 1 }, { n: 'Staatsfeiertag', f: [5, 1] },
        { n: 'Christi Himmelfahrt', o: 39 }, { n: 'Pfingstsonntag', o: 49 }, { n: 'Pfingstmontag', o: 50 }, { n: 'Fronleichnam', o: 60 }, { n: 'Mariä Himmelfahrt', f: [8, 15] },
        { n: 'Nationalfeiertag', f: [10, 26] }, { n: 'Allerheiligen', f: [11, 1] }, { n: 'Mariä Empfängnis', f: [12, 8] }, { n: 'Christtag', f: [12, 25] }, { n: 'Stefanitag', f: [12, 26] }
      ]
    },
    FR: {
      name: 'Frankreich (Festland)', regionen: {}, regeln: [
        { n: 'Jour de l’An', f: [1, 1] }, { n: 'Lundi de Pâques', o: 1 }, { n: 'Fête du Travail', f: [5, 1] }, { n: 'Victoire 1945', f: [5, 8] }, { n: 'Ascension', o: 39 },
        { n: 'Lundi de Pentecôte', o: 50 }, { n: 'Fête nationale', f: [7, 14] }, { n: 'Assomption', f: [8, 15] }, { n: 'Toussaint', f: [11, 1] }, { n: 'Armistice 1918', f: [11, 11] }, { n: 'Noël', f: [12, 25] }
      ]
    }
  };

  function norm(s) { return String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]/g, ''); }
  function landKey(land) {
    var s = String(land || '').trim(), u = s.toUpperCase();
    if (LAENDER[u]) return u;
    var n = norm(s), k = Object.keys(LAENDER);
    for (var i = 0; i < k.length; i++) if (norm(LAENDER[k[i]].name) === n || norm(LAENDER[k[i]].name).indexOf(n) === 0 && n.length > 3) return k[i];
    return null;
  }
  function regionKey(land, text) {
    var L = LAENDER[landKey(land)]; if (!L || text === null || text === undefined || text === '') return null;
    var s = String(text).trim(), u = s.toUpperCase().replace(/^[A-Z]{2}-/, ''); if (L.regionen[u]) return u;
    var n = norm(s), k = Object.keys(L.regionen);
    for (var i = 0; i < k.length; i++) if (norm(L.regionen[k[i]]) === n) return k[i];
    return null;
  }

  function feiertage(land, region, jahr, o) {
    o = o || {}; var lk = landKey(land), L = lk && LAENDER[lk]; if (!L) return [];
    var rk = regionKey(lk, region), mitG = o.gemeinde !== false, ost = ostern(jahr), out = [], gesehen = {};
    L.regeln.forEach(function (r) {
      if (r.ab && jahr < r.ab) return; if (r.bis && jahr > r.bis) return;
      if (r.r && r.r.length && (!rk || r.r.indexOf(rk) < 0)) return;
      if (r.g && !mitG) return;
      var d = r.f ? utc(jahr, r.f[0] - 1, r.f[1]) : r.bb ? bussUndBettag(jahr) : utc(jahr, ost.getUTCMonth(), ost.getUTCDate() + r.o), k = key(d);
      if (gesehen[k]) return; gesehen[k] = 1;
      out.push({ datum: k, name: r.n, wt: wochentag(d) });
    });
    return out.sort(function (a, b) { return a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0; });
  }
  function istFeiertag(land, region, datum, o) {
    var m = /^(\d{4})/.exec(String(datum)); if (!m) return null;
    var l = feiertage(land, region, +m[1], o); for (var i = 0; i < l.length; i++) if (l[i].datum === String(datum).slice(0, 10)) return l[i].name;
    return null;
  }
  function werktage(land, region, jahr, o) { return feiertage(land, region, jahr, o).filter(function (f) { return f.wt <= 5; }).length; }
  function laender() { return Object.keys(LAENDER).map(function (k) { return { id: k, name: LAENDER[k].name, regionen: LAENDER[k].regionen }; }); }
  function regionen(land) { var L = LAENDER[landKey(land)]; return L ? L.regionen : {}; }
  function registrieren(land, def) {
    var k = String(land || '').toUpperCase(); if (!k || !def || !Array.isArray(def.regeln)) throw new Error('Land und Regelliste nötig');
    LAENDER[k] = { name: def.name || k, regionen: def.regionen || {}, regeln: def.regeln }; return k;
  }

  var api = { feiertage: feiertage, istFeiertag: istFeiertag, werktage: werktage, laender: laender, regionen: regionen, regionKey: regionKey, landKey: landKey, registrieren: registrieren, ostern: ostern };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PZFT = api;
})(typeof window !== 'undefined' ? window : this);
