/* Vorgaben aus dem Leitstand (Format ls-vorgaben): Preisbausteine mit Einheit und Mengen je Jahr. Die Mengen werden abgeglichen wie
   die Werte der Planungswerkzeuge: Eine Eingabe der Kalkulation bleibt und erscheint als übersteuert. Ist ein Preisbaustein mit dem
   Leitstand verknüpft, liefert das Prozesszeitentool dafür keine Mengen mehr (Hinweis).
   test/daten/ls-vorgaben-beispiel.json: Beispielfreigabe aus dem Repository Leitstand (tests/daten/erzeuge-beispiel.js).
   Aufruf: node test/uebernahme-leitstand-test.js */
const UE = require('../src/uebernahme.js');
const SC = require('../src/schema.js');
const { projekt } = require('./fall-a.js');
const D = require('./daten/ls-vorgaben-beispiel.json'), U2 = require('./daten/pzt-uebergabe-beispiel-v2.json');
let fails = 0, n = 0;
const ok = (bed, label) => { n++; if (!bed) { fails++; console.log('FEHLER', label); } };
const copy = (x) => JSON.parse(JSON.stringify(x));
const pb = (P, ls) => (P.preise || []).filter((x) => x.ls === ls)[0];
const hat = (r, re) => r.hinweise.some((h) => re.test(h));
const O = { zeit: '2026-12-18T10:00:00.000Z', datei: 'ls-vorgaben-2026-12-17-120000-ls.json' };

// ---------- 0. Mengen je Standort (optional): ändern nichts, gerechnet wird mit der Jahresmenge ----------
{
  const E = copy(D), P1 = projekt(), P2 = projekt(); E.standorte = [{ id: 's1', name: 'Nord' }, { id: 's2', name: 'Süd' }];
  E.preisbausteine.forEach((b) => { b.mengenStandort = { s1: Object.fromEntries(Object.entries(b.mengen).map(([j, m]) => [j, m / 2])), s2: Object.fromEntries(Object.entries(b.mengen).map(([j, m]) => [j, m / 2])) }; });
  const A1 = UE.uebernimmLeitstand(P1, copy(D), O).projekt, A2 = UE.uebernimmLeitstand(P2, E, O).projekt;
  const kern = (P) => JSON.stringify(P.preise.map((x) => [x.ls, x.name, x.mengen]));
  ok(kern(A1) === kern(A2) && A2.preise.some((x) => x.ls), 'Mengen je Standort ändern die Übernahme nicht');
}

// ---------- 1. Erkennen ----------
ok(UE.erkenne(D) === UE.LS && UE.LS === 'leitstand', 'ls-vorgaben wird als Leitstand erkannt');
ok(!UE.leer(D) && UE.leer({ format: 'ls-vorgaben', formatVersion: 1, preisbausteine: [] }), 'leer: ohne Preisbausteine');
const kaputt = UE.bereinige({ format: 'ls-vorgaben', formatVersion: 1, preisbausteine: [{ id: 'a', name: 'A', mengen: { 2027: -5, 2028: 'x', 2029: 3 }, option: 'ja' }, { name: 'ohne Kennung' }] });
ok(kaputt.preisbausteine.length === 1 && JSON.stringify(kaputt.preisbausteine[0].mengen) === '{"2029":3}' && kaputt.preisbausteine[0].option === undefined && kaputt._lesehinweise.length >= 2, 'bereinige: ungültige Mengen, Option und Einträge ohne Kennung übergangen und benannt');

// ---------- 2. Erste Übernahme ----------
const P = projekt(), vorher = JSON.stringify(P);
const r = UE.uebernimmLeitstand(P, D, O);
ok(JSON.stringify(P) === vorher, 'die Akte bleibt unverändert, das Ergebnis ist eine Kopie');
const we = pb(r.projekt, 'pb-we'), ko = pb(r.projekt, 'pb-ko'), va = pb(r.projekt, 'pb-va');
ok(we && we.id === 'pb1' && r.preisbausteine[0].wie === 'name', 'gleicher Name: bestehender Preisbaustein verknüpft');
ok(we.mengen['2029'] === 420000 && we.abgleich.werte.mengen['2028'] === 400000, 'Mengen je Jahr aus den Vorgaben, Stand der Lieferung gemerkt');
ok(ko && va && ko.einheit === 'Position' && va.mengen['2027'] === 300000 && r.preisbausteine.filter((b) => b.wie === 'neu').length === 2, 'neue Preisbausteine mit Einheit und Mengen angelegt');
ok(hat(r, /aus dem Leitstand angelegt.*Abrechnungsart und Preise fehlen/) && hat(r, /Projektdaten im Leitstand abweichend/), 'Hinweise: neue Bausteine, abweichende Projektdaten');
ok(r.projekt.zeitraum.sop === P.zeitraum.sop && r.projekt.kopf.name === D.projekt.name && r.projekt.kopf.standort === 'Hamburg' && r.projekt.kopf.nummer === 'A-2027-014' && r.projekt.kopf.kennung === 'p-nordhafen', 'Projektkopf vom Leitstand (Nr. 63), Laufzeit bleibt die der Kalkulation');
{
  const F = copy(r.projekt); F.kopf.frei = true; F.kopf.kunde = 'Eigener Name';
  const f = UE.uebernimmLeitstand(F, D, O);
  ok(f.projekt.kopf.kunde === 'Eigener Name' && hat(f, /Kunde Muster AG statt Eigener Name/), 'gelöster Projektkopf bleibt, Abweichung als Hinweis');
  const X = copy(D); X.projekt.kennung = 'p-anderes';
  ok(/^Achtung, anderes Projekt/.test(UE.uebernimmLeitstand(r.projekt, X, O).hinweise[0]) && !hat(r, /anderes Projekt/), 'andere Projektkennung: erster Hinweis im Dialog');
  // ohne Projektkennung zählt die Nummer, ohne Nummer der Kunde (Nr. 99)
  const ohne = (k, p) => { const A = copy(r.projekt), B = copy(D); delete A.kopf.kennung; delete A.kopf.nummer; delete A.kopf.kunde; delete B.projekt.kennung; delete B.projekt.nummer; delete B.projekt.kunde; Object.assign(A.kopf, k); Object.assign(B.projekt, p); return UE.uebernimmLeitstand(A, B, O).hinweise.filter((t) => /^Achtung/.test(t)); };
  ok(/Nummer der Datei B-2, in der Kalkulation A-1$/.test(ohne({ nummer: 'A-1', kunde: 'X' }, { nummer: 'B-2', kunde: 'X' })[0]), 'andere Nummer: Hinweis');
  ok(/Kunde der Datei Y AG/.test(ohne({ kunde: 'X AG' }, { kunde: 'Y AG', nummer: 'B-2' })[0]), 'Nummer fehlt auf einer Seite: Kunde verglichen');
  ok(!ohne({ nummer: 'A-1', kunde: 'X' }, { nummer: ' a-1', kunde: 'Y' }).length && !ohne({}, { kunde: 'Y' }).length, 'gleiche Nummer oder keine Angabe: kein Hinweis');
  const pz = UE.bereinige({ format: 'pzt-uebergabe', formatVersion: 2, zeilen: [], projekt: { name: 'P', standort: 'Hamburg', kennung: 'p-1' } });
  ok(pz.projekt.standort === 'Hamburg' && !(pz._lesehinweise || []).length, 'Prozesszeitentool: Standort als Text ohne Lesehinweis');
}
ok(JSON.stringify(Object.keys(r.projekt.quellen.leitstand.laufzeit || {})) === '["sop","eop"]', 'Laufzeit der Vorgaben vermerkt');
ok(r.projekt.quellen.leitstand.freigabe.von === 'ls' && r.projekt.quellen.leitstand.uebernommen === O.zeit, 'Stand der Übernahme vermerkt');
ok(UE.standZu(r.projekt, D) === 'uebernommen' && UE.standZu(r.projekt, Object.assign(copy(D), { freigabe: { zeit: '2026-12-18T12:00:00.000Z', von: 'ls' } })) === 'neu', 'Projektmappe: dieselbe Freigabe übernommen, eine jüngere neu');
ok(SC.pruefe(r.projekt).fehler.length === 0, 'Projektakte gültig ' + JSON.stringify(SC.pruefe(r.projekt).fehler).slice(0, 300));
ok(r.aenderungen.some((a) => /^preise\[pb1\]\.mengen/.test(a.pfad)) && r.aenderungen.some((a) => a.pfad === 'preise[pb1].ls'), 'Änderungen für den Dialog: Mengen und Verknüpfung');

// ---------- 3. Eingabe der Kalkulation bleibt führend ----------
{
  const A = copy(r.projekt), a = pb(A, 'pb-we');
  a.mengen['2028'] = 410000; a.uebersteuert = { mengen: 'Kunde bestätigt 410.000' };
  const gleichD = UE.uebernimmLeitstand(A, D, O);
  ok(pb(gleichD.projekt, 'pb-we').mengen['2028'] === 410000 && !gleichD.konflikte.length, 'unveränderte Vorgabe: übersteuerte Menge bleibt ohne Konflikt');
  const u = UE.uebersteuerungen(A).filter((x) => x.liste === 'preise');
  ok(u.length === 1 && u[0].quelle === 'leitstand' && u[0].feld === 'mengen', 'Übersteuerung der Menge gelistet, Quelle Leitstand');
  const D2 = copy(D); D2.preisbausteine[0].mengen['2028'] = 405000; D2.preisbausteine[0].mengen['2029'] = 430000;
  const neu = UE.uebernimmLeitstand(A, D2, O), x = pb(neu.projekt, 'pb-we');
  ok(x.mengen['2028'] === 410000 && x.mengen['2029'] === 430000 && neu.konflikte.length === 1 && neu.konflikte[0].feld === 'mengen', 'geänderte Vorgabe: übersteuertes Jahr bleibt (Konflikt), die übrigen Jahre folgen dem Leitstand');
  const alle = UE.uebernimmLeitstand(A, D2, Object.assign({ uebernehmen: [a.id + '.mengen'] }, O));
  ok(pb(alle.projekt, 'pb-we').mengen['2028'] === 405000, 'Wert des Werkzeugs auf Wunsch übernommen');
  const D3 = copy(D); D3.preisbausteine = D3.preisbausteine.slice(1);
  const ohne = UE.uebernimmLeitstand(A, D3, O);
  ok(pb(ohne.projekt, 'pb-we') && hat(ohne, /nicht mehr in den Vorgaben des Leitstands/), 'nicht mehr genannter Preisbaustein bleibt (Hinweis)');
  const D4 = copy(D); D4.preisbausteine[0].name = 'WE Palette'; D4.preisbausteine[0].einheit = 'Ladungsträger';
  const um = UE.uebernimmLeitstand(A, D4, O);
  ok(pb(um.projekt, 'pb-we').id === 'pb1' && pb(um.projekt, 'pb-we').name === 'Wareneingang Palette' && hat(um, /Einheit im Leitstand Ladungsträger/), 'Umbenennung im Leitstand: Zuordnung über die Kennung, Name und Einheit pflegt die Kalkulation');
}

// ---------- 4. Prozesszeitentool danach: Mengen führt der Leitstand ----------
{
  const U = copy(U2); U.pbs = U.pbs.map((p) => Object.assign(p, { mengen: { 2027: 1, 2028: 2, 2029: 3 } }));
  U.pbs[0].mengen = { 2027: 380000, 2028: 400000, 2029: 420000 };
  const z = UE.uebernimm(r.projekt, U, { preisbausteine: { 'pb-we': 'pb1', 'pb-ko': ko.id, 'pb-va': va.id }, lohngruppen: { q1: 6, q2: 6 } });
  ok(pb(z.projekt, 'pb-ko').mengen['2028'] === 1250000 && pb(z.projekt, 'pb-va').mengen['2029'] === 320000, 'Prozesszeitentool überschreibt die Mengen des Leitstands nicht');
  ok(hat(z, /Kommissionierung Position: Mengen führt der Leitstand; das Prozesszeitentool rechnet 2027 mit 1/) && !hat(z, /Wareneingang Palette: Mengen führt der Leitstand/), 'Hinweis nur, wo das Prozesszeitentool abweicht');
}

console.log(n + ' Prüfungen' + (fails ? ', ' + fails + ' FEHLER' : ', alle bestanden'));
process.exit(fails ? 1 : 0);
