/* Projektmappe (src/pzt/mappe.js, unveränderte Kopie aus dem Prozesszeitentool): Dateinamen, Erkennen und Ordnen der Stände, Lesen und Freigeben über den Ordnerzugriff des Browsers
   (hier mit einem Ersatzordner, test/hilfe-mappe-ordner.js). Derselbe Baustein liegt im Kalkulationstool und im Lagerplaner.
   Aufruf: node test/mappe-test.js */
'use strict';
const M = require('../src/pzt/mappe.js');
const { fakeOrdner } = require('./hilfe-mappe-ordner.js');
let fails = 0; const check = (c, m) => { if (!c) { fails++; console.log('FEHLER:', m); } else console.log('ok:', m); };
const j = (x) => JSON.stringify(x);

(async () => {
  // ---------- 1. Namen ----------
  const t = new Date(2026, 11, 18, 16, 10, 5);
  check(M.stempel(t) === '2026-12-18-161005', 'Zeitstempel im Dateinamen: Ortszeit, sortierbar');
  check(M.kuerzel(' M. Löhr ') === 'mloehr' && M.kuerzel('../../x') === 'x' && M.kuerzel('abcdefghijkl') === 'abcdefgh' && M.kuerzel(null) === '', 'Kürzel: Kleinbuchstaben und Ziffern, höchstens acht Zeichen');
  check(M.dateiname('pzt-uebergabe', t, 'ML') === 'pzt-uebergabe-2026-12-18-161005-ml.json' && M.dateiname('lp-layout', t, '') === 'lp-layout-2026-12-18-161005.json', 'Dateiname: Format, Zeit, Kürzel');

  // ---------- 2. Stand mit Freigabe, Erkennen ----------
  const U = { format: 'pzt-uebergabe', formatVersion: 2, projekt: { name: 'Muster' }, zeilen: [] };
  const F = M.mitFreigabe(U, { zeit: t, von: 'ML', werkzeug: 'Prozesszeitentool 3' });
  check(!('freigabe' in U) && F.freigabe.von === 'ml' && F.freigabe.zeit === t.toISOString() && F.zeilen === U.zeilen && Object.keys(F).pop() === 'freigabe', 'mitFreigabe: Kopie mit Feld freigabe am Ende, Original unverändert');
  const e = M.eintrag(F, { pfad: 'freigaben/pzt-uebergabe-2026-12-18-161005-ml.json', geaendert: 5 });
  check(e && e.format === 'pzt-uebergabe' && e.formatVersion === 2 && e.zeit === t.getTime() && e.zeitQuelle === 'freigabe' && e.freigegeben && e.von === 'ml' && e.projekt === 'Muster' && e.name === 'pzt-uebergabe-2026-12-18-161005-ml.json' && e.titel === 'Übergabe des Prozesszeitentools', 'Eintrag aus einer Freigabe');
  const eE = M.eintrag({ format: 'lp-layout', formatVersion: 1, erstellt: '2026-12-10T08:00:00.000Z' }, { pfad: 'layout.json', geaendert: 99 });
  const eN = M.eintrag({ format: 'lp-uebergabe' }, { pfad: 'freigaben/lp-uebergabe-2026-12-01-090000.json', geaendert: 99 });
  const eD = M.eintrag({ format: 'lp-uebergabe' }, { pfad: 'von-hand.json', geaendert: 1234567 });
  check(eE.zeitQuelle === 'erstellt' && eE.zeit === Date.parse('2026-12-10T08:00:00.000Z') && !eE.freigegeben && eN.zeitQuelle === 'name' && eN.zeit === new Date(2026, 11, 1, 9, 0, 0).getTime() && eD.zeitQuelle === 'datei' && eD.zeit === 1234567 && eD.formatVersion === 1,
    'Zeit eines Stands: Freigabe, sonst erstellt, sonst Dateiname, sonst Änderungszeit');
  check(M.eintrag({ format: 'calc-projekt' }, {}) === null && M.eintrag(null, {}) === null && M.eintrag([{ format: 'lp-layout' }], {}) === null && M.eintrag({ format: 'toString' }, {}) === null, 'fremde Dateien sind kein Eintrag');
  check(M.eintrag({ format: 'lp-layout', freigabe: { von: '<b>x</b>', werkzeug: 'a\nb', zeit: 'kaputt' }, projekt: 'kein Objekt' }, { pfad: 'a.json', geaendert: 7 }).von === 'bxb', 'Angaben aus fremden Dateien werden bereinigt');
  const L = M.ordne([eD, eE, e, eN]);
  check(L[0] === e && L[1] === eE && M.neueste([eD, eN], 'lp-uebergabe') === eN && M.neueste([eD], 'lp-layout') === null && M.neueste(null, 'lp-layout') === null, 'ordnen: neueste zuerst; neueste je Format');
  check(M.wann(t.getTime()) === '18.12.2026 16:10' && M.wann(0) === '–', 'Zeit für die Anzeige');

  // ---------- 3. Mappe lesen ----------
  const lay = j({ format: 'lp-layout', formatVersion: 1, erstellt: '2026-12-10T08:00:00.000Z', orte: [] });
  const O = fakeOrdner('Projekt Muster', {
    'projekt.pzt.json': j({ stamm: {}, steps: [] }), 'notiz.txt': 'format lp-layout', '~sperre.json': lay, 'alt-uebergabe.json': { text: '\uFEFF' + j({ format: 'pzt-uebergabe', formatVersion: 1, zeilen: [] }), zeit: 1000 },
    'kaputt.json': '{"format": "lp-layout", ', freigaben: { 'lp-layout-2026-12-10-090000-kt.json': lay, 'tief': { 'x.json': lay } }, archiv: { 'y.json': lay } });
  const mappe = { name: O.name, handle: O };
  const r = await M.lies(mappe);
  check(r.eintraege.length === 2 && r.eintraege[0].pfad === 'freigaben/lp-layout-2026-12-10-090000-kt.json' && r.eintraege[1].pfad === 'alt-uebergabe.json' && r.gelesen === 4, 'gelesen werden JSON-Dateien der Mappe und aus freigaben/, keine tieferen Ordner (' + r.eintraege.map((x) => x.pfad).join(', ') + ')');
  check(r.fehler.length === 1 && /^kaputt\.json: /.test(r.fehler[0]), 'beschädigte Übergabe wird genannt, der Rest gelesen');
  check((await M.lies({ name: 'leer', handle: fakeOrdner('leer', {}) })).eintraege.length === 0, 'Mappe ohne freigaben/ ist leer, kein Fehler');

  // ---------- 4. Freigeben ----------
  const g = await M.gibFrei(mappe, U, { von: 'ml', werkzeug: 'Prozesszeitentool 3' });
  const namen = O._namen('freigaben');
  check(g.ok && /^freigaben\/Muster_Prozesszeiten_Uebergabe_\d{4}-\d\d-\d\d-\d{4}\.json$/.test(g.pfad) && namen.length === 3 && O._lies(g.pfad) === g.inhalt && JSON.parse(g.inhalt).freigabe.von === 'ml' && O._fragen === 1, 'Freigabe als neue Datei in freigaben/, Schreibrecht erst jetzt erfragt');
  const zwei = await M.schreibe(mappe, g.name, 'x'), drei = await M.schreibe(mappe, g.name, 'y');
  check(zwei.ok && zwei.pfad === g.pfad.replace('.json', '-2.json') && drei.pfad === g.pfad.replace('.json', '-3.json') && O._lies(g.pfad) === g.inhalt, 'gleicher Name: neue Datei mit -2, -3; nichts wird überschrieben');
  const gT = await M.gibFrei(mappe, { zeilen: [] }, { von: 'ml', format: 'pzt-uebergabe', text: (d) => 'T' + j(d) });
  check(gT.ok && /^T\{"zeilen":\[\],"freigabe":/.test(O._lies(gT.pfad)) && /^pzt-uebergabe-/.test(gT.name), 'eigene Serialisierung und Format für den Namen');
  const nein = fakeOrdner('gesperrt', {}, { ablehnen: true }), gN = await M.gibFrei({ name: 'gesperrt', handle: nein }, U, { von: 'ml' });
  check(!gN.ok && gN.grund === 'recht' && nein._namen('').length === 0 && /Muster_Prozesszeiten_Uebergabe_.*\.json/.test(gN.name) && JSON.parse(gN.inhalt).freigabe, 'Schreibrecht abgelehnt: nichts geschrieben, Inhalt und Name für den Download');
  const gO = await M.gibFrei({ name: 'x', handle: null, dateien: [] }, U, {});
  check(!gO.ok && gO.grund === 'kein-ordner' && typeof gO.inhalt === 'string', 'Mappe aus der Dateiauswahl: Freigabe geht als Download');
  const nach = await M.lies(mappe);
  check(nach.eintraege.filter((x) => x.format === 'pzt-uebergabe' && x.freigegeben).length === 1 && nach.eintraege[0].freigegeben && nach.eintraege[0].pfad === g.pfad, 'neu gelesen: die Freigabe steht in der Mappe, als neuester Stand');

  // ---------- 5. Ordner wählen, Dateiauswahl ----------
  let f = null; try { await M.waehle(); } catch (x) { f = x; }
  check(f && f.name === 'KeinOrdnerzugriff' && !M.kann(), 'ohne Ordnerzugriff des Browsers: benannter Fehler für den Rückfall');
  globalThis.showDirectoryPicker = async () => { const x = new Error('abgebrochen'); x.name = 'AbortError'; throw x; };
  check(M.kann() && (await M.waehle()) === null, 'Auswahl abgebrochen: keine Mappe');
  globalThis.showDirectoryPicker = async (o) => { check(o.mode === 'read', 'gewählt wird mit Leserecht'); return O; };
  const w = await M.waehle();
  check(w && w.name === 'Projekt Muster' && w.handle === O, 'gewählter Ordner wird zur Mappe');
  check((await M.oeffne(fakeOrdner('a', {}, { lesen: 'prompt' }), false)) === null && (await M.oeffne(fakeOrdner('a', {}, { lesen: 'prompt' }), true)).name === 'a' && (await M.oeffne(null, true)) === null, 'gemerkter Ordner: ohne Klick keine Nachfrage, mit Klick geöffnet');
  delete globalThis.showDirectoryPicker;
  // Arbeitsdateien im eigenen Unterordner: nie überschreiben, neueste zuerst, für die Freigaben unsichtbar
  {
    const W = fakeOrdner('Mappe', { freigaben: { 'l.json': lay } }), m = { name: 'Mappe', handle: W }, n = 'A_B_C_Kalkulation_Projekt_2026-12-30-0910.calc.json';
    check((await M.arbeitsdateien(m, 'kalkulation', '.calc.json')).length === 0 && !W._k.kalkulation, 'ohne Unterordner: leere Liste, nichts angelegt');
    const p1 = await M.legeAb(m, 'kalkulation', n, 'eins'), p2 = await M.legeAb(m, 'kalkulation', n, 'zwei'), p3 = await M.legeAb(m, 'kalkulation', n.replace('0910', '0800'), 'alt');
    check(p1.pfad === 'kalkulation/' + n && p2.pfad === 'kalkulation/' + n.replace('.calc.json', '-2.calc.json') && p3.ok && W._lies(p1.pfad) === 'eins', 'zweite Datei derselben Minute: -2 vor der ganzen Endung, erste unverändert');
    check((await M.legeAb(m, 'angebot', 'a.csv', '\ufeffNr;Preis')).pfad === 'angebot/a.csv' && (await M.legeAb(m, 'angebot', 'a.csv', '\ufeffNr')).pfad === 'angebot/a-2.csv', 'CSV mit Kennung am Dateianfang');
    W._lege('kalkulation/notiz.txt', 'x');
    const L = await M.arbeitsdateien(m, 'kalkulation', '.calc.json');
    check(L.length === 3 && await L[0].lies() === 'zwei' && await L[1].lies() === 'eins' && await L[2].lies() === 'alt' && L[0].nr === 2 && L[0].zeit > L[2].zeit, 'Liste: neueste zuerst, fremde Dateien bleiben außen vor');
    check((await M.lies(m)).eintraege.length === 1, 'Freigaben: Arbeitsdateien stören nicht');
    check((await M.arbeitsdateien({ name: 'x', handle: null }, 'kalkulation', '.calc.json')).length === 0 && (await M.legeAb({ handle: null }, 'kalkulation', n, 'x')).grund === 'kein-ordner', 'nur gelesene Mappe: keine Arbeitsdateien');
  }
  // Neue Fassung ohne Änderung für den Empfänger
  {
    const f = (d, zeit, wie) => { const x = JSON.parse(JSON.stringify(d)); x.erstellt = zeit; x.freigabe = { zeit, von: 'x' }; if (wie) wie(x); return M.eintrag(x, { pfad: zeit + '.json' }); };
    const V = { format: 'ls-vorgaben', formatVersion: 1, projekt: { name: 'P', nummer: '1' }, jahre: [2027], preisbausteine: [{ id: 'a', mengen: { 2027: 10 } }] }, t1 = '2026-12-01T08:00:00.000Z', t2 = '2026-12-02T08:00:00.000Z', alt = f(V, t1);
    const g = (neu, wer, zeit) => M.ohneAenderung([neu, alt], neu, zeit || t1, wer);
    check(g(f(V, t2), 'pzt') && g(f(V, t2), 'kalk') && g(f(V, t2), 'lp', Date.parse(t1)), 'nur die Zeit ist neu: keine Änderung');
    const num = f(V, t2, (x) => { x.projekt = { nummer: '2', name: 'P' }; });
    check(g(num, 'pzt') && g(num, 'lp') && !g(num, 'kalk'), 'Projektnummer: zählt nur für die Kalkulation, Reihenfolge der Felder zählt nicht');
    check(!g(f(V, t2, (x) => { x.preisbausteine[0].mengen[2027] = 11; }), 'pzt'), 'Menge geändert: neu');
    check(!g(f(V, t2), 'pzt', '2026-11-01T08:00:00.000Z') && !g(f(V, t2), 'pzt', 'x') && !M.ohneAenderung(null, null, t1, 'pzt'), 'übernommene Fassung liegt nicht in der Mappe: gilt als neu');
    const F = { format: 'lp-layout', formatVersion: 1, projekt: { name: 'P', standort: { id: 's1' } }, orte: [], ffz: [{ typ: 'stapler', anzahl: 2 }] }, l1 = f(F, t1);
    const l2 = f(F, t2, (x) => { x.ffz[0].anzahl = 3; }), l3 = f(F, t2, (x) => { x.orte.push({ id: 'o' }); }), l4 = f(F, t2, (x) => { x.projekt.standort.id = 's2'; });
    check(M.ohneAenderung([l2, l1], l2, t1, 'pzt') && !M.ohneAenderung([l3, l1], l3, t1, 'pzt') && !M.ohneAenderung([l4, l1], l4, t1, 'pzt'), 'Layout: Gerätezahl zählt nicht, Orte und Standort schon');
  }
  const datei = (pfad, text) => ({ name: pfad.split('/').pop(), webkitRelativePath: pfad, size: text.length, lastModified: 42, text: async () => text });
  const A = M.ausDateien([datei('Mappe/a.json', lay), datei('Mappe/freigaben/b.json', lay), datei('Mappe/freigaben/tief/c.json', lay), datei('Mappe/archiv/d.json', lay), datei('Mappe/e.txt', lay)]);
  const rA = await M.lies(A);
  check(A.name === 'Mappe' && A.handle === null && rA.eintraege.length === 2 && rA.eintraege.every((x) => x.zeitQuelle === 'erstellt'), 'Dateiauswahl des Ordners: dieselben Dateien wie mit Ordnerzugriff');

  // ---------- 6. Kalkulation: Freigabe im Vermerk der Quelle, Stand einer Übergabe gegenüber der letzten Übernahme ----------
  {
    const UE = require('../src/uebernahme.js'), SC = require('../src/schema.js');
    const { projekt } = require('./fall-a.js');
    const UG = require('./daten/pzt-uebergabe-beispiel-geraete.json'), ULP = require('./daten/lp-uebergabe-beispiel.json');
    const kopie = (x) => JSON.parse(JSON.stringify(x));
    const frei = (U0, zeit, von) => M.mitFreigabe(U0, { zeit: new Date(zeit), von });
    const P0 = projekt();
    check(UE.standZu(P0, UG) === 'neu' && UE.standZu(P0, ULP) === 'neu' && UE.standZu(null, UG) === 'neu', 'noch nichts übernommen: jeder Stand ist neu');
    // Prozesszeitentool
    const U1 = UE.bereinige(frei(UG, '2026-12-18T10:00:00Z', 'ML'));
    check(U1.freigabe.zeit === '2026-12-18T10:00:00.000Z' && U1.freigabe.von === 'ml' && !U1._lesehinweise, 'bereinige lässt die Freigabe stehen (Zeit, Kürzel), ohne Lesehinweis');
    const b = UE.bereinige(Object.assign(kopie(UG), { freigabe: { zeit: 'gestern', von: '<x>' } })), b2 = UE.bereinige(Object.assign(kopie(UG), { freigabe: 'x' }));
    check(b.freigabe === undefined && b2.freigabe === undefined, 'Freigabe ohne lesbare Zeit wird übergangen');
    const r1 = UE.uebernimm(P0, U1, { zeit: '2026-12-18T10:05:00.000Z', datei: 'pzt-uebergabe-2026-12-18-110000-ml.json' });
    const q1 = r1.projekt.quellen.prozesszeitentool;
    check(q1.freigabe.zeit === '2026-12-18T10:00:00.000Z' && q1.freigabe.von === 'ml' && q1.mengenVariante === 'Zielmenge' && SC.pruefe(r1.projekt).ok, 'Übernahme vermerkt die Freigabe an der Quelle; Schema gültig');
    check(UE.standZu(r1.projekt, frei(UG, '2026-12-18T10:00:00Z', 'ml')) === 'uebernommen' && UE.standZu(r1.projekt, frei(UG, '2026-12-18T12:00:00Z', 'ml')) === 'neu' && UE.standZu(r1.projekt, frei(UG, '2026-12-17T12:00:00Z', 'ml')) === 'aelter', 'dieselbe Freigabe: übernommen; jüngere: neu; ältere: älter');
    check(UE.standZu(r1.projekt, UG) === 'unklar', 'von Hand abgelegte Übergabe ohne Zeitangabe: Stand unklar');
    const rAlt = UE.uebernimm(P0, UE.bereinige(UG), { zeit: '2026-12-18T10:05:00.000Z', datei: 'alt.json' });
    check(!rAlt.projekt.quellen.prozesszeitentool.freigabe && UE.standZu(rAlt.projekt, frei(UG, '2026-12-18T12:00:00Z', 'ml')) === 'neu' && UE.standZu(rAlt.projekt, frei(UG, '2026-12-18T09:00:00Z', 'ml')) === 'aelter', 'Übernahme aus einer Datei ohne Freigabe: verglichen wird mit dem Zeitpunkt der Übernahme');
    // Lagerplaner: Freigabe, sonst das Erstelldatum der Datei
    const L1 = UE.uebernimmLager(P0, UE.bereinige(frei(ULP, '2026-12-11T09:00:00Z', 'kt')), { zeit: '2026-12-11T09:10:00.000Z', datei: 'lp.json' });
    check(L1.projekt.quellen.lagerplaner.freigabe.von === 'kt' && UE.standZu(L1.projekt, frei(ULP, '2026-12-11T09:00:00Z', 'kt')) === 'uebernommen' && UE.standZu(L1.projekt, frei(ULP, '2026-12-12T09:00:00Z', 'kt')) === 'neu', 'Lagerplaner: Freigabe vermerkt und verglichen');
    const L2 = UE.uebernimmLager(P0, UE.bereinige(ULP), { zeit: '2026-12-11T09:10:00.000Z', datei: 'lp.json' });
    check(UE.standZu(L2.projekt, ULP) === 'uebernommen' && UE.standZu(L2.projekt, Object.assign(kopie(ULP), { erstellt: '2099-01-01T00:00:00.000Z' })) === 'neu', 'Lagerplaner ohne Freigabe: verglichen wird das Erstelldatum der Datei');
    // je Standort
    const mitSt = (id, zeit) => { const u = kopie(ULP); u.projekt = Object.assign({}, u.projekt, { standort: { id, name: id.toUpperCase() } }); return frei(u, zeit, 'kt'); };
    const S1 = UE.uebernimmLager(P0, UE.bereinige(mitSt('nord', '2026-12-11T09:00:00Z')), { zeit: '2026-12-11T09:10:00.000Z', datei: 'nord.json' });
    check(S1.projekt.quellen.lagerplaner.standorte.nord.freigabe.von === 'kt' && UE.standZu(S1.projekt, mitSt('nord', '2026-12-11T09:00:00Z')) === 'uebernommen' && UE.standZu(S1.projekt, mitSt('sued', '2026-12-11T09:00:00Z')) === 'neu' && UE.standZu(S1.projekt, mitSt('nord', '2026-12-13T09:00:00Z')) === 'neu' && SC.pruefe(S1.projekt).ok,
      'Lagerplaner mit Standorten: Stand je Standort');
  }

  console.log(fails ? fails + ' Prüfung(en) fehlgeschlagen' : 'Projektmappe: alle Prüfungen bestanden');
  process.exit(fails ? 1 : 0);
})().catch((x) => { console.error(x); process.exit(1); });
