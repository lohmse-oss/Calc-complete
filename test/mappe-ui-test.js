/* Oberflächentest Projektmappe: dist/kalkulationstool.html im Browser (Playwright, Chromium), der Ordner ist ein Ersatzordner im
 * Speicher (test/hilfe-mappe-ordner.js).
 *   npm run build && node test/mappe-ui-test.js
 * Prüft: Ordner wählen, neueste Stände je Übergabe, Stand gegenüber der letzten Übernahme (neu, übernommen), Übernehmen über den
 * bekannten Dialog, neuer Stand nach „Neu einlesen“ mit Prüfung, Freigabe des Ergebnisses (Nr. 56), neue Kalkulation aus der Mappe,
 * Browser ohne Ordnerzugriff. */
const path = require('path'), fs = require('fs'), os = require('os'), assert = require('assert');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('Playwright fehlt: Oberflächentest Projektmappe übersprungen (npm i -D playwright)'); process.exit(0); }
const { baue } = require('../build.js');
const { fakeOrdner } = require('./hilfe-mappe-ordner.js');
const M = require('../src/pzt/mappe.js');
const LPU = require('./daten/lp-uebergabe-beispiel.json'), PZTG = require('./daten/pzt-uebergabe-beispiel-geraete.json'), LSV = require('./daten/ls-vorgaben-beispiel.json');
const DATEI = path.join(__dirname, '..', 'dist', 'kalkulationstool.html'), URL = 'file://' + DATEI;
const frei = (U, zeit, von) => JSON.stringify(M.mitFreigabe(U, { zeit: new Date(zeit), von, werkzeug: 'Test' }));
// Dieselbe Übergabe mit geändertem Inhalt; nur eine Fassung mit anderem Inhalt gilt als neu (Nr. 113)
const PZTN = Object.assign({}, PZTG, { hinweise: (PZTG.hinweise || []).concat('Test') });
const BAUM = { 'notiz.txt': 'x', freigaben: { 'lp-uebergabe-2026-12-11-100000-kt.json': frei(LPU, '2026-12-11T09:00:00Z', 'kt'), 'pzt-uebergabe-2026-12-12-100000-ml.json': frei(PZTG, '2026-12-12T09:00:00Z', 'ml'),
  'pzt-uebergabe-2026-12-01-100000-ml.json': frei(PZTG, '2026-12-01T09:00:00Z', 'ml') } };

let n = 0;
function ok(cond, text) { assert.ok(cond, text); n++; }

(async () => {
  assert.strictEqual(fs.readFileSync(DATEI, 'utf8'), baue(), 'dist/kalkulationstool.html ist nicht aktuell: npm run build');
  const browser = await chromium.launch();
  const fehler = [];
  const seite = async (init, arg) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, deviceScaleFactor: process.env.KALK_BILDER ? 2 : 1 }), pg = await ctx.newPage();
    pg.on('console', (m) => { if (m.type() === 'error') fehler.push(m.text()); });
    pg.on('pageerror', (e) => fehler.push(e.message));
    await pg.addInitScript('window.KALK_TEST = {}; window.fakeOrdner = ' + fakeOrdner.toString() + ';');
    await pg.addInitScript(init, arg);
    await pg.goto(URL);
    await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('kalk-stufe', 'voll'); });
    await pg.reload(); await pg.waitForTimeout(150);
    return { ctx, pg };
  };
  const geh = async (pg, v) => { await pg.evaluate((v) => { location.hash = '#/' + v; window.dispatchEvent(new PopStateEvent('popstate')); }, v); await pg.waitForTimeout(80); };
  const zeile = (pg, f) => pg.$eval('#mappe-tab tr[data-mappe="' + f + '"]', (tr) => Array.prototype.map.call(tr.cells, (c) => c.textContent.trim()).join(' | '));
  const staende = (pg, k) => pg.waitForFunction((k) => { const m = window.KALK_TEST.mappe(); return m && m.eintraege.length === k; }, k);

  // ───── 1. Ordner wählen, Stände lesen ─────
  let { ctx, pg } = await seite((baum) => { window.ORDNER = window.fakeOrdner('Projekt Muster', baum); window.showDirectoryPicker = async () => window.ORDNER; }, BAUM);
  await pg.click('#main [data-act="beispiel"]'); await pg.waitForTimeout(150);
  await geh(pg, 'uebernahme');
  ok(/Noch kein Ordner gewählt/.test(await pg.textContent('#mappe-karte')) && !(await pg.$('#mappe-tab')), 'Karte Projektmappe: noch kein Ordner');
  await pg.click('#mappe-karte [data-act="mappe-waehlen"]'); await staende(pg, 3); await pg.waitForTimeout(120);
  ok(/Ordner „Projekt Muster“$/.test(await pg.textContent('[data-mappe-ordner]')) && (await pg.$$('#mappe-tab tbody tr')).length === 3 && !!(await pg.$('#mappe-tab tr[data-mappe="kalk-ergebnis"]')), 'Ordner gewählt: je Übergabe der neueste Stand (zwei Zeilen aus drei Dateien) und die Zeile für das eigene Ergebnis');
  let zl = await zeile(pg, 'lp-uebergabe'), zp = await zeile(pg, 'pzt-uebergabe');
  ok(/^Übergabe des Lagerplanersfreigaben\/lp-uebergabe-2026-12-11-100000-kt\.json \| kt \| 11\.12\.2026 \d\d:00 \| neu \| Übernehmen …$/.test(zl), 'Lagerplaner: Datei, Kürzel, Zeit, neu (' + zl + ')');
  ok(/pzt-uebergabe-2026-12-12-100000-ml\.json \| ml \| 12\.12\.2026 \d\d:00 \| neu \| Übernehmen …$/.test(zp), 'Prozesszeitentool: der jüngere der beiden Stände');
  ok(/Projektmappe „Projekt Muster“: 2 Übergaben, 2 neu/.test(await pg.textContent('#toast')), 'Meldung nennt die Zahl der neuen Stände');
  let pr = await pg.evaluate(() => window.KALK_TEST.S.pruef.filter((p) => /^Projektmappe:/.test(p.text)).map((p) => p.ampel + ' ' + p.text));
  ok(pr.length === 2 && pr.every((t) => /^gelb Projektmappe: .* liegt vor und ist noch nicht übernommen \(1[12]\.12\.2026/.test(t)), 'Prüfungen: noch nicht übernommene Stände der Mappe sind zu prüfen');
  const stufe = () => pg.evaluate(() => (document.querySelector('.kstreifen') || document.body).textContent);
  ok(/Zu prüfen/.test(await stufe()), 'Freigabestufe „Zu prüfen“, solange ein Stand nicht übernommen ist (Nr. 97)');
  if (process.env.KALK_BILDER) await (await pg.$('#mappe-karte')).screenshot({ path: path.join(process.env.KALK_BILDER, 'kalk-mappe-karte.png') });

  // ───── 2. Übernehmen über den bekannten Dialog ─────
  await pg.click('#mappe-tab tr[data-mappe="lp-uebergabe"] [data-act="mappe-nimm"]'); await pg.waitForTimeout(200);
  ok(await pg.evaluate(() => document.querySelector('#dlg').open) && /Übernahme aus dem Lagerplaner/.test(await pg.textContent('#dlg')), 'Übernehmen öffnet den Dialog der Übernahme');
  await pg.click('#dlg button[value="ok"]'); await pg.waitForTimeout(250);
  let q = await pg.evaluate(() => window.KALK_TEST.S.P.quellen.lagerplaner);
  ok(q.freigabe.von === 'kt' && q.freigabe.zeit === '2026-12-11T09:00:00.000Z' && q.datei === 'lp-uebergabe-2026-12-11-100000-kt.json', 'Quelle vermerkt Freigabe und Datei');
  ok(/\| übernommen \| Erneut übernehmen …$/.test(await zeile(pg, 'lp-uebergabe')) && /\| neu \|/.test(await zeile(pg, 'pzt-uebergabe')), 'Lagerplaner jetzt „übernommen“, Prozesszeitentool weiter „neu“');
  await pg.click('#mappe-tab tr[data-mappe="pzt-uebergabe"] [data-act="mappe-nimm"]'); await pg.waitForTimeout(200);
  for (let k = 0; k < (await pg.$$('#dlg input[data-ue-lg]')).length; k++) { await pg.fill('#dlg input[data-ue-lg] >> nth=' + k, '6'); await pg.press('#dlg input[data-ue-lg] >> nth=' + k, 'Tab'); await pg.waitForTimeout(60); }
  await pg.click('#dlg button[value="ok"]'); await pg.waitForTimeout(250);
  ok(/\| übernommen \|/.test(await zeile(pg, 'pzt-uebergabe')) && await pg.evaluate(() => window.KALK_TEST.S.P.quellen.prozesszeitentool.freigabe.von) === 'ml', 'Prozesszeitentool übernommen');
  pr = await pg.evaluate(() => window.KALK_TEST.S.pruef.filter((p) => /^Projektmappe:/.test(p.text)).length);
  ok(pr === 0, 'alles übernommen: keine Prüfung zur Mappe');

  // ───── 3. Neuer Stand von außen ─────
  await pg.evaluate((t) => window.ORDNER._lege('freigaben/gleich.json', t), frei(PZTG, '2026-12-14T09:00:00Z', 'ml'));
  await pg.click('#mappe-karte [data-act="mappe-neu"]'); await staende(pg, 4); await pg.waitForTimeout(120);
  ok(/gleich\.json \| ml \| 14\.12\.2026 \d\d:00 \| übernommen \|/.test(await zeile(pg, 'pzt-uebergabe')), 'jüngere Fassung mit gleichem Inhalt gilt als übernommen');
  await pg.evaluate(() => { delete window.ORDNER._k.freigaben._k['gleich.json']; });
  await pg.evaluate((t) => window.ORDNER._lege('freigaben/pzt-uebergabe-2026-12-15-100000-ml.json', t), frei(PZTN, '2026-12-15T09:00:00Z', 'ml'));
  await pg.click('#mappe-karte [data-act="mappe-neu"]'); await staende(pg, 4); await pg.waitForTimeout(120);
  ok(/pzt-uebergabe-2026-12-15-100000-ml\.json \| ml \| 15\.12\.2026 \d\d:00 \| neu \| Übernehmen …$/.test(await zeile(pg, 'pzt-uebergabe')), 'Neu einlesen: der jüngere Stand ist neu');
  pr = await pg.evaluate(() => window.KALK_TEST.S.pruef.filter((p) => /^Projektmappe:/.test(p.text)).map((p) => p.ampel + ' ' + p.text));
  ok(pr.length === 1 && /^gelb Projektmappe: Übergabe des Prozesszeitentools liegt in einem neueren Stand vor \(15\.12\.2026 \d\d:00, von ml\)$/.test(pr[0]), 'Prüfung gelb: neuerer Stand in der Mappe (' + pr[0] + ')');
  if (process.env.KALK_BILDER) await (await pg.$('#mappe-karte')).screenshot({ path: path.join(process.env.KALK_BILDER, 'kalk-mappe-neu.png') });
  // von Hand abgelegte Datei ohne Zeitangabe, jünger als alles andere
  await pg.evaluate((t) => window.ORDNER._lege('uebergabe-von-hand.json', t), JSON.stringify(PZTG));
  await pg.click('#mappe-karte [data-act="mappe-neu"]'); await staende(pg, 5); await pg.waitForTimeout(120);
  ok(/uebergabe-von-hand\.json \| von Hand abgelegt \| .* \| ohne Freigabe abgelegt \| Übernehmen …$/.test(await zeile(pg, 'pzt-uebergabe')), 'von Hand abgelegte Übergabe: Stand unklar, Übernehmen möglich');

  // ───── 3b. Ergebnis der Kalkulation freigeben (Nr. 56) ─────
  ok(/^Ergebnis der Kalkulation.* \| – \| – \| noch nicht freigegeben \| Ergebnis freigeben$/.test(await zeile(pg, 'kalk-ergebnis')), 'Karte: Ergebnis noch nicht freigegeben');
  await pg.fill('#mappe-kuerzel', 'A. B.'); await pg.press('#mappe-kuerzel', 'Tab'); await pg.waitForTimeout(60);
  ok(await pg.inputValue('#mappe-kuerzel') === 'ab', 'Kürzel wird bereinigt');
  await pg.click('#mappe-karte [data-act="mappe-ergebnis"]'); await staende(pg, 6); await pg.waitForTimeout(150);
  const namen = await pg.evaluate(() => window.ORDNER._namen('freigaben').filter((x) => /_Kalkulation_Ergebnis_/.test(x)));
  ok(namen.length === 1 && /_Kalkulation_Ergebnis_\d{4}-\d\d-\d\d-\d{4}\.json$/.test(namen[0]) && /Ergebnis in die Projektmappe „Projekt Muster“ freigegeben/.test(await pg.textContent('#toast')), 'Freigabe als neue Datei in freigaben/ (' + namen[0] + ')');
  const ER = JSON.parse(await pg.evaluate((n) => window.ORDNER._lies('freigaben/' + n), namen[0]));
  const RR = await pg.evaluate(() => { const R = window.KALK_TEST.S.R; return { u: R.oto.angebot.umsatz, j: R.jahre.length, k: R.kostentraeger.length, lz: R.laufzeitumsatz.angebot }; });
  ok(ER.format === 'kalk-ergebnis' && ER.formatVersion === 1 && ER.freigabe.von === 'ab' && ER.freigabe.werkzeug === 'Kalkulationstool' && Math.abs(ER.oto.angebot.umsatz - RR.u) < 0.01 && Math.abs(ER.laufzeit.umsatz - RR.lz) < 0.01 &&
    ER.jahre.length === RR.j && ER.preise.length === RR.k && ER.quellen.lagerplaner && ER.quellen.prozesszeitentool && !ER.personal && !ER.lohn, 'Inhalt: OtO-Werte, Laufzeit, Jahre, Preise, Stand der Übernahmen; keine Projektakte');
  ok(/^Ergebnis der Kalkulationfreigaben\/.*_Kalkulation_Ergebnis_.*\.json \| ab \| \d\d\.\d\d\.\d{4} \d\d:\d\d \| entspricht dem Arbeitsstand \| Ergebnis freigeben Leitstand öffnen$/.test(await zeile(pg, 'kalk-ergebnis')), 'Karte: Freigabe entspricht dem Arbeitsstand (' + await zeile(pg, 'kalk-ergebnis') + ')');
  ok(!(await pg.evaluate(() => window.KALK_TEST.S.pruef.some((p) => /freigegebene Ergebnis/.test(p.text)))), 'keine Prüfung, solange die Freigabe dem Arbeitsstand entspricht');
  await pg.evaluate(() => window.KALK_TEST.aendere((P) => { P.zielmarge = 0.123; }, 'Test')); await pg.waitForTimeout(150);
  ok(/weicht vom Arbeitsstand ab/.test(await zeile(pg, 'kalk-ergebnis')) && await pg.evaluate(() => window.KALK_TEST.S.pruef.some((p) => p.ampel === 'info' && /^Projektmappe: Das freigegebene Ergebnis der Kalkulation \(.*\) entspricht nicht dem Arbeitsstand$/.test(p.text))), 'nach einer Änderung: Karte und Prüfung melden die Abweichung');
  if (process.env.KALK_BILDER) await (await pg.$('#mappe-karte')).screenshot({ path: path.join(process.env.KALK_BILDER, 'kalk-mappe-ergebnis.png') });
  await geh(pg, 'summary');
  await pg.click('#main [data-act="mappe-ergebnis"]'); await staende(pg, 7); await pg.waitForTimeout(120);
  ok((await pg.evaluate(() => window.ORDNER._namen('freigaben').filter((x) => /_Kalkulation_Ergebnis_/.test(x)))).length === 2, 'Management-Summary: zweite Freigabe als weitere Datei, nichts überschrieben');

  // ───── 3c. Vorgaben des Leitstands (Nr. 57) ─────
  await geh(pg, 'uebernahme');
  await pg.evaluate((t) => window.ORDNER._lege('freigaben/ls-vorgaben-2026-12-17-120000-ls.json', t), JSON.stringify(LSV));
  await pg.click('#mappe-karte [data-act="mappe-neu"]'); await staende(pg, 8); await pg.waitForTimeout(120);
  ok(/^Vorgaben des Leitstandsfreigaben\/ls-vorgaben-2026-12-17-120000-ls\.json \| ls \| 17\.12\.2026 \d\d:00 \| neu \| Übernehmen …$/.test(await zeile(pg, 'ls-vorgaben')), 'Vorgaben des Leitstands: Zeile in der Projektmappe, neu');
  await pg.click('#mappe-tab tr[data-mappe="ls-vorgaben"] [data-act="mappe-nimm"]'); await pg.waitForTimeout(200);
  ok(/Übernahme aus dem Leitstand/.test(await pg.textContent('#dlg')) && (await pg.$$('#dlg select[data-ue-pb]')).length === LSV.preisbausteine.length, 'Dialog der Übernahme mit der Zuordnung je Preisbaustein');
  if (process.env.KALK_BILDER) await (await pg.$('#dlg')).screenshot({ path: path.join(process.env.KALK_BILDER, 'kalk-vorgaben-dialog.png') });
  await pg.click('#dlg button[value="ok"]'); await pg.waitForTimeout(250);
  const ls = await pg.evaluate(() => { const P = window.KALK_TEST.S.P; return { q: P.quellen.leitstand, n: P.preise.filter((x) => x.ls).length, ko: P.preise.filter((x) => x.ls === 'pb-ko')[0] }; });
  ok(ls.q.freigabe.von === 'ls' && ls.n === LSV.preisbausteine.length && ls.ko.mengen['2028'] === 1250000, 'Vorgaben übernommen: Preisbausteine verknüpft, Mengen je Jahr, Freigabe vermerkt');
  ok(/\| übernommen \| Erneut übernehmen …$/.test(await zeile(pg, 'ls-vorgaben')), 'Zeile jetzt „übernommen“');
  await geh(pg, 'projekt');
  ok(await pg.isDisabled('#f-kopf-standort') && await pg.inputValue('#f-kopf-standort') === 'Hamburg' && await pg.isEnabled('#f-kopf-bearbeiter'), 'Kopfdaten: vom Leitstand vorgegeben und gesperrt');
  if (process.env.KALK_BILDER) await (await pg.$('#kopfdaten')).screenshot({ path: path.join(process.env.KALK_BILDER, 'kalk-kopfdaten.png') });
  await pg.click('[data-act="kopf-loesen"]'); await pg.fill('#f-kopf-standort', 'Bremen'); await pg.press('#f-kopf-standort', 'Tab'); await pg.waitForTimeout(80);
  ok(await pg.evaluate(() => window.KALK_TEST.S.P.kopf.standort) === 'Bremen', 'Lösen gibt die Kopfdaten frei');
  await pg.click('[data-act="kopf-sperren"]'); await pg.waitForTimeout(80);
  ok(await pg.isDisabled('#f-kopf-standort') && await pg.inputValue('#f-kopf-standort') === 'Hamburg', 'Wieder vom Leitstand: Werte der Vorgaben, gesperrt');
  ok(fehler.length === 0, 'bis hierher keine Fehler in der Konsole: ' + fehler.slice(0, 2).join(' | '));
  await ctx.close();

  // Lohngruppen mit der Tastatur: Tab kommt im nächsten Feld an, jede Eingabe bleibt
  const lohngruppenMitTab = async (s) => {
    const felder = '#dlg input[data-ue-lg]', m = (await s.$$(felder)).length;
    await s.focus(felder + ' >> nth=0');
    for (let k = 0; k < m; k++) {
      await s.keyboard.press('Control+a'); await s.keyboard.type('7');
      for (let t = 0; t < 4; t++) {
        await s.keyboard.press('Tab'); await s.waitForTimeout(80);
        if (await s.evaluate((x) => x.i >= x.m || document.activeElement === document.querySelectorAll(x.f)[x.i], { i: k + 1, m, f: felder })) break;
      }
    }
    const werte = await s.$$eval(felder, (e) => e.map((x) => x.value));
    ok(m > 1 && werte.every((v) => v === '7'), 'Lohngruppen mit Tab eingetragen, alle bleiben stehen: ' + werte.join());
  };
  // ───── 3d. Kalkulation in der Mappe (Nr. 112), Übergabe auf älteren Vorgaben (Nr. 114) ─────
  const lsAm = (zeit, f) => { const d = JSON.parse(JSON.stringify(LSV)); d.erstellt = zeit; d.freigabe = { zeit, von: 'ls' }; if (f) f(d); return JSON.stringify(d); };
  const T1 = '2026-12-10T08:00:00.000Z', T2 = '2026-12-13T08:00:00.000Z', PZTA = Object.assign({}, PZTG, { quellen: { leitstand: { erstellt: T1, freigabe: { zeit: T1, von: 'ls' } } } });
  ({ ctx, pg } = await seite((baum) => { window.ORDNER = window.fakeOrdner('Mappe', baum); window.showDirectoryPicker = async () => window.ORDNER; },
    { freigaben: { 'ls1.json': lsAm(T1), 'pzt.json': frei(PZTA, '2026-12-12T09:00:00Z', 'ml') } }));
  let ladungen = 0; pg.on('download', () => { ladungen++; });
  await pg.click('#main [data-act="beispiel"]'); await pg.waitForTimeout(150); await geh(pg, 'uebernahme');
  await pg.click('#mappe-karte [data-act="mappe-waehlen"]'); await staende(pg, 2); await pg.waitForTimeout(150);
  const veraltet = () => pg.evaluate(() => window.KALK_TEST.S.pruef.filter((p) => /beruht auf älteren Vorgaben/.test(p.text)).map((p) => p.ampel + ' ' + p.text));
  ok((await veraltet()).length === 0 && !(await pg.$('#mappe-arbeit')), 'Übergabe auf den Vorgaben der Mappe: keine Prüfung; noch keine Kalkulation in der Mappe');
  await pg.evaluate((t) => window.ORDNER._lege('freigaben/ls2.json', t), lsAm(T2, (d) => { d.projekt.nummer = 'N-2'; }));
  await pg.click('#mappe-karte [data-act="mappe-neu"]'); await staende(pg, 3); await pg.waitForTimeout(150);
  ok((await veraltet()).length === 0, 'nur die Projektnummer geändert: das Personal gilt weiter');
  await pg.evaluate((t) => window.ORDNER._lege('freigaben/ls3.json', t), lsAm('2026-12-14T08:00:00.000Z', (d) => { const m = d.preisbausteine.find((b) => b.mengen).mengen; m[Object.keys(m)[0]] += 1000; }));
  await pg.click('#mappe-karte [data-act="mappe-neu"]'); await staende(pg, 4); await pg.waitForTimeout(150);
  let ve = await veraltet();
  ok(ve.length === 1 && /^gelb Übergabe des Prozesszeitentools beruht auf älteren Vorgaben/.test(ve[0]), 'Menge geändert: Prüfung gelb (' + ve[0] + ')');
  const akten = () => pg.evaluate(() => window.ORDNER._namen('kalkulation'));
  const akteWarten = async (k) => { await pg.waitForFunction((k) => window.ORDNER._namen('kalkulation').length === k, k); await pg.waitForTimeout(200); };
  await pg.evaluate(() => window.KALK_TEST.aendere((P) => { P.zielmarge = 0.111; }, 'Test')); await pg.waitForTimeout(100);
  await pg.click('#btn-save'); await akteWarten(1);
  ok(/_Kalkulation_Projekt_.*\.calc\.json$/.test((await akten())[0]) && ladungen === 0 && /Gespeichert in der Projektmappe: kalkulation\//.test(await pg.textContent('#toast')) && !(await pg.evaluate(() => window.KALK_TEST.S.dirty)), 'Speichern legt die Kalkulation in kalkulation/ ab, kein Download');
  await pg.evaluate(() => window.KALK_TEST.aendere((P) => { P.zielmarge = 0.122; }, 'Test')); await pg.waitForTimeout(100);
  await pg.click('#btn-save'); await akteWarten(2);
  ok(!/Achtung/.test(await pg.textContent('#toast')), 'zweites Speichern: neue Datei, kein Hinweis auf einen anderen Stand');
  await pg.evaluate(() => { const K = window.ORDNER._k.kalkulation._k, n = Object.keys(K)[0]; window.ORDNER._lege('kalkulation/' + n.replace(/\d{4}-\d\d-\d\d-\d{4}/, '2099-01-01-0800'), K[n]._st.text); });
  await pg.evaluate(() => window.KALK_TEST.aendere((P) => { P.zielmarge = 0.133; }, 'Test')); await pg.waitForTimeout(100);
  await pg.click('#btn-save'); await akteWarten(4);
  ok(/Achtung: In der Mappe lag schon ein anderer Arbeitsstand vom 01\.01\.2099/.test(await pg.textContent('#toast')), 'hat jemand anders weitergearbeitet, sagt es die Meldung');
  if (process.env.KALK_BILDER) await (await pg.$('#mappe-karte')).screenshot({ path: path.join(process.env.KALK_BILDER, 'kalk-mappe-akte.png') });
  await pg.selectOption('#mappe-arbeit', '0'); await pg.click('[data-act="mappe-arbeit"]'); await pg.waitForTimeout(400);
  ok(await pg.evaluate(() => window.KALK_TEST.S.P.zielmarge) === 0.111, 'Öffnen aus der Mappe lädt die gewählte Kalkulation');
  // Vertretung: nichts offen, die Mappe bietet die jüngste Kalkulation an
  const stand = await pg.evaluate(() => { const K = window.ORDNER._k, o = {}; ['freigaben', 'kalkulation'].forEach((d) => { o[d] = {}; Object.keys(K[d]._k).forEach((n) => { o[d][n] = K[d]._k[n]._st.text; }); }); return o; });
  await ctx.close();
  ({ ctx, pg } = await seite((baum) => { window.ORDNER = window.fakeOrdner('Mappe', baum); window.showDirectoryPicker = async () => window.ORDNER; }, stand));
  await pg.evaluate(() => document.querySelector('[data-act="mappe-oeffnen"]').click()); await staende(pg, 4); await pg.waitForTimeout(250);
  ok(/In der Mappe liegt eine Kalkulation vom 01\.01\.2099/.test(await pg.textContent('#dlg')), 'ohne offene Kalkulation: die jüngste der Mappe wird angeboten');
  await pg.click('#dlg .dlg-f button >> nth=0'); await pg.waitForTimeout(400);
  ok(await pg.evaluate(() => window.KALK_TEST.S.P.zielmarge) === 0.111, 'Vertretung arbeitet mit der Kalkulation der Mappe weiter');
  await ctx.close();

  // ───── 3e. Anderes Ergebnis in der Mappe (Nr. 115) ─────
  ({ ctx, pg } = await seite(() => { window.ORDNER = window.fakeOrdner('Mappe', {}); window.showDirectoryPicker = async () => window.ORDNER; }));
  ladungen = 0; pg.on('download', () => { ladungen++; });
  await pg.click('#main [data-act="beispiel"]'); await pg.waitForTimeout(150); await geh(pg, 'uebernahme');
  await pg.click('#mappe-karte [data-act="mappe-waehlen"]'); await pg.waitForFunction(() => window.KALK_TEST.mappe()); await pg.waitForTimeout(150);
  const setze = (v) => pg.evaluate((v) => window.KALK_TEST.aendere((P) => { P.zielmarge = v; }, 'Test'), v);
  const dlgOffen = () => pg.evaluate(() => document.querySelector('#dlg').open);
  const ergebnisse = () => pg.evaluate(() => window.ORDNER._namen('freigaben').length);
  const freigeben = async () => { await pg.click('#mappe-karte [data-act="mappe-ergebnis"]'); await pg.waitForTimeout(400); };
  await freigeben(); ok(!(await dlgOffen()) && await ergebnisse() === 1, 'erste Freigabe: keine Rückfrage');
  await setze(0.101); await pg.waitForTimeout(100); await freigeben();
  ok(!(await dlgOffen()) && await ergebnisse() === 2, 'eigenes früheres Ergebnis: keine Rückfrage');
  const fremd = async (zeit, um) => pg.evaluate(([zeit, um]) => { const K = window.ORDNER._k.freigaben._k, d = JSON.parse(K[Object.keys(K)[0]]._st.text); d.freigabe = { zeit, von: 'xy' }; d.laufzeit.umsatz = um; d.datei = 'andere.calc.json'; window.ORDNER._lege('freigaben/fremd-' + um + '.json', JSON.stringify(d)); }, [zeit, um]);
  await fremd(new Date(Date.now() + 120000).toISOString(), 1234567);
  await setze(0.102); await pg.waitForTimeout(100); await freigeben();
  const dt = await pg.textContent('#dlg');
  ok(await dlgOffen() && /Ein Ergebnis vom .*, von xy, stammt nicht aus dieser Datei/.test(dt) && /1\.234\.567/.test(dt), 'jemand anders hat freigegeben: Rückfrage mit beiden Werten');
  if (process.env.KALK_BILDER) await (await pg.$('#dlg')).screenshot({ path: path.join(process.env.KALK_BILDER, 'kalk-anderes-ergebnis.png') });
  await pg.click('#dlg button.prim'); await pg.waitForTimeout(200);
  ok(await ergebnisse() === 3, 'Abbrechen gibt nichts frei');
  // Datei aus der Mappe wieder öffnen: eigene Freigabe bleibt bekannt
  await pg.evaluate(() => { delete window.ORDNER._k.freigaben._k['fremd-1234567.json']; });
  await pg.click('#mappe-karte [data-act="mappe-neu"]'); await pg.waitForTimeout(250);
  await pg.click('#btn-save'); await pg.waitForTimeout(300);
  const neueste = await pg.evaluate(() => { const K = window.ORDNER._k.kalkulation._k, n = Object.keys(K).pop(); return { n, zeit: JSON.parse(K[n]._st.text).ergebnis }; });
  ok(isFinite(Date.parse(neueste.zeit)), 'Arbeitsdatei nennt die bekannte Freigabe');
  await pg.selectOption('#mappe-arbeit', '0'); await pg.click('[data-act="mappe-arbeit"]'); await pg.waitForTimeout(400); await geh(pg, 'uebernahme');
  await setze(0.103); await pg.waitForTimeout(100); await freigeben();
  ok(!(await dlgOffen()) && await ergebnisse() === 3, 'nach dem Öffnen aus der Mappe: keine Rückfrage zum eigenen Ergebnis');
  await pg.evaluate(() => { window.KALK_TEST.S.meta.ergebnis = ''; });   // wie frisch geöffnet: nur die Herkunft im Ergebnis zählt
  await setze(0.104); await pg.waitForTimeout(100); await freigeben();
  ok(!(await dlgOffen()) && await ergebnisse() === 4, 'Ergebnis nennt die offene Datei als Herkunft: keine Rückfrage');

  // ───── 3f. Angebot abgeben (Nr. 116) ─────
  await geh(pg, 'staende');
  await pg.fill('#st-titel', 'Runde 1'); await pg.fill('#st-bearb', 'Anna Kalk'); await pg.click('#main [data-act="st-frieren"]'); await pg.waitForTimeout(150);
  ok(!(await pg.$('[data-act="st-abgeben"]')), 'nicht freigegebener Stand: kein Knopf „Abgeben“');
  await pg.click('#main [data-act="st-freigeben"]'); await pg.waitForTimeout(100); await pg.fill('#fg-durch', 'Bernd Prüf'); await pg.selectOption('#fg-rolle', 'geschaeftsfuehrung');
  for (const f of ['#fg-annahmen', '#fg-begruendung']) if (await pg.$(f)) await pg.fill(f, 'Test');
  await pg.click('#dlg button.prim'); await pg.waitForTimeout(400);
  await setze(0.2); await pg.waitForTimeout(100);   // Weiterarbeit nach der Freigabe: abgegeben wird der Stand
  await pg.click('[data-act="st-abgeben"]'); await pg.waitForTimeout(400);
  ok(/„Runde 1“, freigegeben von Bernd Prüf: Ergebnis und Preisanlage gehen in die Projektmappe/.test(await pg.textContent('#dlg')) && !(await pg.$('#ergebnis-anders')), 'Abgeben fragt einmal nach und nennt das Ziel');
  await pg.click('#dlg button.prim'); await pg.waitForFunction(() => window.ORDNER._namen('angebot').length === 1); await pg.waitForTimeout(300);
  const ab = await pg.evaluate(() => { const F = window.ORDNER._k.freigaben._k, n = Object.keys(F).pop(), A = window.ORDNER._k.angebot._k, a = Object.keys(A)[0]; return { d: JSON.parse(F[n]._st.text), a, csv: A[a]._st.text, P: window.KALK_TEST.S.P, um: window.KALK_TEST.S.P.staende[0].kennzahlen.laufzeitumsatz}; });
  ok(ab.d.abgabe.titel === 'Runde 1' && ab.d.abgabe.durch === 'Bernd Prüf' && ab.d.abgabe.bearbeiter === 'Anna Kalk' && Math.abs(ab.d.laufzeit.umsatz - ab.um) < 0.01 && ab.d.projekt.zielmarge === 0.104 && ab.P.zielmarge === 0.2, 'Ergebnis der Mappe: Werte des Stands, nicht des Arbeitsstands, mit Vermerk');
  ok(/_Preisanlage_.*\.csv$/.test(ab.a) && /freigegeben von Bernd Prüf/.test(ab.csv) && ladungen === 0 && ab.P.ergebnis.stand === ab.P.staende[0].id, 'Preisanlage liegt in angebot/, die Akte nennt den abgegebenen Stand');
  ok(/Abgegeben\./.test(await pg.textContent('#toast')) && /abgegeben/.test(await pg.textContent('#main .tb tbody tr')), 'Meldung und Marke „abgegeben“');
  if (process.env.KALK_BILDER) await pg.screenshot({ path: path.join(process.env.KALK_BILDER, 'kalk-abgabe.png') });
  await geh(pg, 'uebernahme');
  ok(/weicht vom Arbeitsstand ab/.test(await zeile(pg, 'kalk-ergebnis')), 'Weiterarbeit: Ergebnis weicht vom Arbeitsstand ab');
  await setze(0.104); await pg.waitForTimeout(150);
  ok(/abgegeben, entspricht dem Arbeitsstand/.test(await zeile(pg, 'kalk-ergebnis')), 'Arbeitsstand wieder wie abgegeben');
  await ctx.close();

  // ───── 4. Ohne geöffnete Kalkulation: neue Kalkulation aus der Mappe ─────
  ({ ctx, pg } = await seite((baum) => { window.ORDNER = window.fakeOrdner('Projekt Muster', baum); window.showDirectoryPicker = async () => window.ORDNER; }, BAUM));
  await pg.evaluate(() => document.querySelector('[data-act="mappe-oeffnen"]').click());
  await staende(pg, 3); await pg.waitForTimeout(200);
  ok(await pg.evaluate(() => document.querySelector('#dlg').open) && /Neue Kalkulation aus einem Stand der Mappe/.test(await pg.textContent('#dlg')) && (await pg.$$('#dlg .dlg-f button')).length === 5, 'ohne Kalkulation: alle nacheinander oder ein Stand der Mappe');
  await pg.setViewportSize({ width: 1366, height: 900 });
  ok(await pg.evaluate(() => { const d = document.querySelector('#dlg').getBoundingClientRect(); return [...document.querySelectorAll('#dlg .dlg-f button')].every((b) => { const r = b.getBoundingClientRect(); return r.left >= d.left && r.right <= d.right; }); }), 'alle Knöpfe des Dialogs liegen im Dialog');
  await pg.click('#dlg .dlg-f button >> nth=2'); await pg.waitForTimeout(250);
  await lohngruppenMitTab(pg);
  ok(/Übernahme aus dem Prozesszeitentool/.test(await pg.textContent('#dlg')), 'gewählter Stand öffnet die Übernahme');
  for (let k = 0; k < (await pg.$$('#dlg input[data-ue-lg]')).length; k++) { await pg.fill('#dlg input[data-ue-lg] >> nth=' + k, '6'); await pg.press('#dlg input[data-ue-lg] >> nth=' + k, 'Tab'); await pg.waitForTimeout(60); }
  await pg.click('#dlg button[value="ok"]'); await pg.waitForTimeout(250);
  ok(await pg.evaluate(() => { const P = window.KALK_TEST.S.P; return !!P && P.kopf.name === 'Beispiel mit Geräten' && P.quellen.prozesszeitentool.freigabe.von === 'ml'; }), 'neue Kalkulation aus dem Stand der Mappe, Freigabe vermerkt');
  await ctx.close();

  // ───── 4b. Alle Stände nacheinander, neue Stände beim Zurückkehren (Nr. 65) ─────
  ({ ctx, pg } = await seite((baum) => { window.ORDNER = window.fakeOrdner('Projekt Muster', baum); window.showDirectoryPicker = async () => window.ORDNER; }, BAUM));
  const nimm = async () => {
    for (let k = 0; k < (await pg.$$('#dlg input[data-ue-lg]')).length; k++) { await pg.fill('#dlg input[data-ue-lg] >> nth=' + k, '6'); await pg.press('#dlg input[data-ue-lg] >> nth=' + k, 'Tab'); await pg.waitForTimeout(60); }
    await pg.click('#dlg button[value="ok"]'); await pg.waitForTimeout(250);
  };
  await pg.evaluate(() => document.querySelector('[data-act="mappe-oeffnen"]').click()); await staende(pg, 3); await pg.waitForTimeout(200);
  await pg.click('#dlg .dlg-f button >> nth=0'); await pg.waitForTimeout(250);
  ok(/Übernahme aus dem Lagerplaner/.test(await pg.textContent('#dlg')) && await pg.getAttribute('#dlg', 'data-folge') === '1 von 2', 'Alle nacheinander: erster Dialog, 1 von 2');
  await nimm();
  ok(/Übernahme aus dem Prozesszeitentool/.test(await pg.textContent('#dlg')) && await pg.getAttribute('#dlg', 'data-folge') === '2 von 2', 'Übernehmen führt zum nächsten Stand');
  await nimm();
  ok(await pg.evaluate(() => !document.querySelector('#dlg').open && !document.querySelector('#dlg').hasAttribute('data-folge') && ['lagerplaner', 'prozesszeitentool'].every((q) => window.KALK_TEST.S.P.quellen[q])), 'beide Stände übernommen');
  await geh(pg, 'start');
  ok(/Ergebnis im Leitstand/.test(await pg.textContent('.ms')) && !(await pg.$('#main [data-act="mappe-alles"]')), 'Startseite: Meilenstein „Ergebnis im Leitstand“, nichts Neues offen');
  const zurueck = async () => { await pg.evaluate(() => window.dispatchEvent(new Event('focus'))); await pg.waitForTimeout(250); };
  await pg.evaluate(() => { document.querySelector('#toast').textContent = ''; }); await zurueck();
  ok(await pg.textContent('#toast') === '', 'Zurückkehren ohne Änderung: keine Meldung');
  await pg.evaluate((t) => { window.ORDNER._lege('freigaben/pzt-uebergabe-2026-12-20-100000-ml.json', t[0]); window.ORDNER._lege('freigaben/ls-vorgaben-2026-12-20-120000-ls.json', t[1]); }, [frei(PZTN, '2026-12-20T09:00:00Z', 'ml'), JSON.stringify(LSV)]);
  await zurueck();
  ok(/Neu in der Projektmappe: .*Leitstand.*Prozesszeitentool/.test(await pg.textContent('#toast')) && /Nächster Schritt:.*Neu in der Projektmappe.*Alles Neue übernehmen/.test(await pg.textContent('.ms-naechst')), 'Zurückkehren: neue Stände gemeldet, Startseite nennt sie als nächsten Schritt');
  await pg.click('#toast [data-act="mappe-alles"]'); await pg.waitForTimeout(250);
  ok(/Übernahme aus dem Leitstand/.test(await pg.textContent('#dlg')), 'Knopf in der Meldung öffnet die erste Übernahme');
  await pg.click('#dlg button[value="abbrechen"]'); await pg.waitForTimeout(250);
  ok(await pg.evaluate(() => !document.querySelector('#dlg').open), 'Abbrechen beendet die Folge');

  // ───── 4c. Prüfungen abhaken ─────
  await geh(pg, 'pruefung');
  const P0 = () => pg.evaluate(() => ({ gelb: window.KALK_TEST.S.pruef.filter((c) => c.ampel === 'gelb').length, n: window.KALK_TEST.S.pruef.length, g: window.KALK_TEST.S.geprueft.length, v: (window.KALK_TEST.S.P.pruefvermerke || []).length, u: JSON.stringify(window.KALK_TEST.S.R) }));
  const vorHaken = await P0(), wahlZ = '.pz:has-text("Ziel-EBITA-Marge der Gesellschaft fehlt")';
  ok(!(await pg.$('.pz.rot [data-act="pf-haken"]')) && !(await pg.$('.pz:has-text("Freigabe durch die") [data-act="pf-haken"]')), 'Fehler und Freigabestufe sind nicht abhakbar');
  await pg.click(wahlZ + ' [data-act="pf-haken"]'); await pg.click('#dlg button[value="ok"]');
  ok(await pg.evaluate(() => document.querySelector('#dlg').open), 'ohne Grund bleibt der Dialog offen');
  await pg.fill('#hak-grund', 'mit <Controlling> geklärt'); await pg.fill('#hak-kuerzel', 'A. B.'); await pg.press('#hak-kuerzel', 'Enter'); await pg.waitForTimeout(200);
  let hk = await P0();
  ok(hk.gelb === vorHaken.gelb - 1 && hk.g === 1 && hk.v === 1 && hk.u === vorHaken.u, 'abgehakt: zählt nicht mehr mit, Rechnung unverändert');
  await pg.click('details[data-pzg="geprueft"] summary'); await pg.waitForTimeout(60);
  ok(/Ziel-EBITA-Marge der Gesellschaft fehlt.*mit <Controlling> geklärt · ab · /.test(await pg.textContent('details[data-pzg="geprueft"]')), 'Geprüft: Meldung, Grund, Kürzel, Zeit');
  if (process.env.KALK_BILDER) await pg.screenshot({ path: path.join(process.env.KALK_BILDER, 'kalk-geprueft.png') });
  await pg.click('[data-act="pf-offen"]'); await pg.waitForTimeout(150); hk = await P0();
  ok(hk.gelb === vorHaken.gelb && hk.g === 0 && await pg.evaluate(() => !('pruefvermerke' in window.KALK_TEST.S.P)), 'Wieder öffnen stellt die Prüfung zurück');
  // gleiche Prüfung an mehreren Einträgen: gebündelt, gemeinsam abhaken; anderer Wert öffnet wieder
  await pg.evaluate(() => window.KALK_TEST.aendere((P) => { [1, 2, 3].forEach((k) => P.capex.push({ id: 'tst' + k, name: 'Testgerät ' + k, lp: 'tst' + k, menge: 1 })); }, 'Test')); await pg.waitForTimeout(150);
  const gr = '.pz-gruppe.gelb:has-text("Stückpreis fehlt")';
  ok(/^\d+ × Investition …: Stückpreis fehlt/.test(await pg.textContent(gr + ' summary')), 'gleiche Prüfungen als eine Zeile (' + await pg.textContent(gr + ' summary') + ')');
  await pg.click(gr + ' summary'); await pg.click(gr + ' > p [data-act="pf-haken"]'); await pg.fill('#hak-grund', 'Preis folgt'); await pg.click('#dlg button[value="ok"]'); await pg.waitForTimeout(200);
  hk = await P0(); ok(hk.g >= 3 && !(await pg.$(gr)), 'Alle abhaken: ' + hk.g + ' gemeinsam geprüft');
  await pg.evaluate(() => window.KALK_TEST.aendere((P) => { P.capex.filter((x) => x.id === 'tst1')[0].name = 'Anderes Gerät'; }, 'Test')); await pg.waitForTimeout(150);
  ok((await P0()).g === hk.g - 1, 'geänderte Meldung ist wieder offen, die übrigen bleiben geprüft');
  // Nachtstunden ohne Schichtzuschlag bleiben als Prüfung sichtbar, bis der Zuschlag da ist
  const nacht = (zuschlag) => pg.evaluate((z) => { window.KALK_TEST.aendere((P) => { const f = P.personal[0]; delete f.schichtmodell; f.zeitarten = { 2027: { werktag: 100, werktagNacht: 50 } }; if (z === null) delete f.schichtzuschlag; else f.schichtzuschlag = { 2027: z }; }, 'Test'); }, zuschlag);
  const laufzeit = (eop) => pg.evaluate((e) => { window.KALK_TEST.aendere((P) => { P.quellen = P.quellen || {}; P.quellen.leitstand = Object.assign({}, P.quellen.leitstand, { laufzeit: { sop: P.zeitraum.sop, eop: e || P.zeitraum.eop } }); }, 'Test'); }, eop);
  await laufzeit('2039-12-31'); await geh(pg, 'pruefung'); ok(/Laufzeit weicht von den Vorgaben des Leitstands ab: .* bis 31\.12\.2039/.test(await pg.textContent('#main')), 'Prüfung: Laufzeit weicht von den Vorgaben ab');
  await laufzeit(null); await pg.waitForTimeout(150); ok(!/Laufzeit weicht/.test(await pg.textContent('#main')), 'gleiche Laufzeit: keine Prüfung');
  await nacht(null); await geh(pg, 'pruefung'); ok(/Schichtzuschlag fehlt: 1 Funktion arbeitet nachts/.test(await pg.textContent('#main')), 'Prüfung: Nachtstunden ohne Schichtzuschlag');
  await nacht(0.08); await pg.waitForTimeout(150); ok(!/Schichtzuschlag fehlt/.test(await pg.textContent('#main')), 'mit Schichtzuschlag keine Prüfung');
  // Neue Kalkulation: Die Mappe des vorigen Projekts wird gelöst und bleibt als Angebot
  ok(!!(await pg.evaluate(() => window.KALK_TEST.mappe())), 'vorher ist eine Mappe offen');
  await pg.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-act', 'neu'); b.id = 'tst-neu'; document.querySelector('#main').appendChild(b); }); await pg.click('#tst-neu', { force: true });
  await pg.waitForTimeout(150); if (!(await pg.$('#ss-name'))) { await pg.click('#dlg button.prim'); await pg.waitForTimeout(150); }
  // Übergabe wählen bei verbundener Mappe: zuerst deren Stände, die Datei als zweiter Weg (Nr. 99)
  await pg.click('#dlg button.prim'); await pg.waitForTimeout(150);
  ok(/Neue Kalkulation aus einem Stand der Mappe/.test(await pg.textContent('#dlg')) && /Datei wählen …/.test(await pg.textContent('#dlg .dlg-f')), 'Übergabe wählen bietet zuerst die Projektmappe an');
  await pg.click('#dlg .dlg-f button:last-child'); await pg.waitForTimeout(100); await pg.click('#tst-neu', { force: true }); await pg.waitForTimeout(150);
  if (!(await pg.$('#ss-name'))) { await pg.click('#dlg button.prim'); await pg.waitForTimeout(150); }
  await pg.fill('#ss-name', 'Anderes Projekt'); await pg.press('#ss-name', 'Enter'); await pg.waitForTimeout(150); await geh(pg, 'uebernahme');
  ok(!(await pg.evaluate(() => window.KALK_TEST.mappe())) && !(await pg.$('#mappe-tab')) && !!(await pg.$('[data-act="mappe-gemerkt"]')), 'Neue Kalkulation: Mappe des vorigen Projekts ist gelöst');
  await pg.evaluate(() => window.KALK_TEST.aendere((P) => { P.quellen = { lagerplaner: { uebernommen: '2026-12-11T09:00:00.000Z' } }; }, 'Test')); await pg.waitForTimeout(150);
  ok(await pg.textContent('[data-ue-stand="lagerplaner"]') === 'nicht verbunden' && await pg.textContent('[data-ue-stand="prozesszeitentool"]') === 'noch nicht übernommen', 'ohne Projektmappe: „nicht verbunden“ statt „übernommen“ (Nr. 99)');
  // Gleichartige Übersteuerungen mit einer Begründung (Nr. 98)
  await pg.evaluate(() => window.KALK_TEST.aendere((P) => { [1, 2, 3].forEach((k) => P.personal.push({ id: 'ub' + k, name: 'Funktion ' + k, schichtzuschlagSteuerfrei: 0.05, abgleich: { quelle: 'prozesszeitentool', werte: { schichtzuschlagSteuerfrei: 0.02 } } })); }, 'Test')); await geh(pg, 'pruefung');
  const ub = '.pz:has-text("steuerfreier Schichtzuschlag weicht bei 3 Einträgen")';
  ok((await pg.$$(ub)).length === 1 && !/schichtzuschlagSteuerfrei/.test(await pg.textContent('#main')), 'drei gleiche Übersteuerungen: eine Prüfung mit lesbarem Namen');
  await pg.click(ub + ' [data-act="pf-fix"]'); await pg.waitForTimeout(100); await pg.fill('#ue-grund', 'Tarif seit Januar'); await pg.click('#dlg button.prim'); await pg.waitForTimeout(200);
  ok(!(await pg.$(ub)) && await pg.evaluate(() => window.KALK_TEST.S.P.personal.filter((f) => (f.uebersteuert || {}).schichtzuschlagSteuerfrei === 'Tarif seit Januar').length === 3), 'gemeinsam begründet: Grund an allen drei Einträgen');
  await ctx.close();

  // ───── Längere Arbeit: kurz blitzt nichts auf, lang mit Fortschritt; Simulation im Hintergrund mit Anzeige ─────
  ({ ctx, pg } = await seite(() => { window.showDirectoryPicker = undefined; }));
  await pg.click('#main [data-act="beispiel"]'); await pg.waitForTimeout(150);
  const lang = await pg.evaluate(async () => {
    const A = window.PZARBEIT, k = () => { const e = document.querySelector('.arbeit'); return e && !e.hidden && getComputedStyle(e).opacity === '1' ? e.textContent : ''; }, warte = (ms) => new Promise((r) => setTimeout(r, ms));
    const datei = (i) => ({ name: i + '.json', size: 2, lastModified: 1, text: async () => { await warte(450); return '{}'; } });
    const p = A.mit('Projektmappe wird gelesen', (a) => window.PZMAPPE.lies({ dateien: Array.from({ length: 12 }, (_, i) => ({ pfad: i + '.json', datei: datei(i) })) }, (n, alle) => a.stand(n + ' von ' + alle)));
    await warte(150); const frueh = k(); await warte(600); const spaet = k(); await p; return { frueh, spaet, danach: k() };
  });
  ok(lang.frueh === '' && /^Projektmappe wird gelesen\d+ von 12/.test(lang.spaet) && lang.danach === '', 'Anzeige erst nach 0,3 s, mit Fortschritt, danach weg ' + JSON.stringify(lang));
  await geh(pg, 'risiko'); await pg.click('#main [data-act="mc-rechnen"]');
  ok(await pg.evaluate(() => window.PZARBEIT.laeuft()) === 1, 'Simulation: Anzeige läuft mit');
  await pg.waitForFunction(() => window.KALK_TEST.S.mc, null, { timeout: 60000 });
  ok(await pg.evaluate(() => window.PZARBEIT.laeuft()) === 0, 'Simulation: Anzeige endet mit dem Ergebnis');
  await ctx.close();

  // ───── 5. Browser ohne Ordnerzugriff: Dateiauswahl des Ordners ─────
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kalk-mappe-')); fs.mkdirSync(path.join(tmp, 'freigaben')); fs.mkdirSync(path.join(tmp, 'archiv'));
  fs.writeFileSync(path.join(tmp, 'freigaben', 'lp-uebergabe-2026-12-11-100000-kt.json'), BAUM.freigaben['lp-uebergabe-2026-12-11-100000-kt.json']); fs.writeFileSync(path.join(tmp, 'archiv', 'alt.json'), JSON.stringify(PZTG));
  ({ ctx, pg } = await seite(() => { window.showDirectoryPicker = undefined; }));
  await pg.click('#main [data-act="beispiel"]'); await pg.waitForTimeout(150);
  await geh(pg, 'uebernahme');
  const [wahl] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('#mappe-karte [data-act="mappe-waehlen"]')]);
  await wahl.setFiles(tmp); await staende(pg, 1); await pg.waitForTimeout(120);
  ok(/nur gelesen$/.test(await pg.textContent('[data-mappe-ordner]')) && (await pg.$$('#mappe-tab tbody tr')).length === 2 && /\| kt \|.*\| neu \|/.test(await zeile(pg, 'lp-uebergabe')), 'Dateiauswahl des Ordners: gelesen wird dasselbe (nur die Mappe und freigaben/)');
  // Offener Punkt der Freigabe (Nr. 97): erst begründen, Abbrechen gibt nichts frei
  await pg.click('#mappe-karte [data-act="mappe-ergebnis"]'); await pg.waitForTimeout(150);
  ok(/Zu prüfen: Begründung für die Freigabe/.test(await pg.textContent('#dlg')), 'Stand nicht übernommen: Freigabe des Ergebnisses verlangt eine Begründung');
  await pg.click('#dlg button[value="abbrechen"]').catch(() => pg.keyboard.press('Escape')); await pg.waitForTimeout(150);
  ok(await pg.evaluate(() => !(window.KALK_TEST.S.P.pruefvermerke || []).length), 'Abbrechen vermerkt nichts');
  await pg.click('#mappe-karte [data-act="mappe-ergebnis"]'); await pg.waitForTimeout(150); await pg.fill('#hak-grund', 'Flächen unverändert'); await pg.fill('#hak-kuerzel', 'ab');
  const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#dlg button[value="ok"]')]);
  ok(/begründet: Flächen unverändert \(ab\)/.test(JSON.parse(fs.readFileSync(await dl.path(), 'utf8')).stufe.grund || ''), 'Ergebnis nennt die Begründung');
  ok(/_Kalkulation_Ergebnis_\d{4}-\d\d-\d\d-\d{4}\.json$/.test(dl.suggestedFilename()) && /heruntergeladen\. Die Datei in den Unterordner freigaben der Mappe legen/.test(await pg.textContent('#toast')), 'nur gelesen: Freigabe als Download mit Hinweis');
  await ctx.close(); fs.rmSync(tmp, { recursive: true, force: true });

  ok(!fehler.length, 'Keine Fehler in der Konsole: ' + fehler.join(' | '));
  await browser.close();
  console.log('Oberflächentest Projektmappe: ' + n + ' Prüfungen bestanden');
})().catch((e) => { console.error(e); process.exit(1); });
