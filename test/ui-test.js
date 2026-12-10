/* Oberflächentest: dist/kalkulationstool.html im Browser (Playwright, Chromium).
 *   npm run build && npm run test:ui
 * Prüft: keine Fehler in der Konsole, alle Ansichten zeichnen, Kennzahlen = Rechenkern, Ändern und Rückgängig,
 * Prüfungen reagieren, Speichern und Öffnen ergeben dieselbe Projektakte, Entwurf überlebt das Neuladen, CSV-Export. */
const path = require('path'), fs = require('fs'), assert = require('assert');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('Playwright fehlt: Oberflächentest übersprungen (npm i -D playwright)'); process.exit(0); }
const K = require('../src/kalk-kern.js'), S = require('../src/schema.js'), { beispiel, baue } = require('../build.js');
const DATEI = path.join(__dirname, '..', 'dist', 'kalkulationstool.html'), URL = 'file://' + DATEI;

let n = 0;
function ok(cond, text) { assert.ok(cond, text); n++; }
const de = (v) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(v);

(async () => {
  assert.strictEqual(fs.readFileSync(DATEI, 'utf8'), baue(), 'dist/kalkulationstool.html ist nicht aktuell: npm run build');
  const B = beispiel(), R = K.rechne(B.projekt);
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const pg = await ctx.newPage();
  const fehler = [];
  pg.on('console', (m) => { if (m.type() === 'error') fehler.push(m.text()); });
  pg.on('pageerror', (e) => fehler.push(e.message));
  await pg.addInitScript(() => { window.KALK_TEST = {}; });
  await pg.goto(URL);
  await pg.evaluate(() => localStorage.clear());
  await pg.reload();
  const st = () => pg.evaluate(() => { const s = window.KALK_TEST.S; return { view: s.view, dirty: s.dirty, undo: s.undo.length, angebot: s.R && s.R.laufzeitumsatz ? s.R.laufzeitumsatz.angebot : null, pruef: s.pruef.map((c) => c.ampel + ' ' + c.reg + ' ' + c.text) }; });
  const geh = async (v) => { await pg.evaluate((v) => { location.hash = '#/' + v; window.dispatchEvent(new PopStateEvent('popstate')); }, v); await pg.waitForTimeout(60); };
  const tippe = async (sel, wert) => { await pg.fill(sel, wert); await pg.press(sel, 'Enter'); await pg.waitForTimeout(80); };

  // Leerer Start
  ok((await pg.textContent('#main')).includes('Neue Kalkulation'), 'Start ohne Kalkulation bietet „Neue Kalkulation“');
  ok((await pg.textContent('#fs-amp')).includes('Noch keine Eingaben'), 'Qualitätsstatus ohne Eingaben neutral');

  // Beispiel: Kennzahlen wie der Rechenkern
  await pg.click('#main [data-act="beispiel"]'); await pg.waitForTimeout(150);
  let s = await st();
  ok(Math.abs(s.angebot - R.laufzeitumsatz.angebot) < 0.005, 'Laufzeitumsatz der Oberfläche = Rechenkern');
  ok(Math.abs(R.laufzeitumsatz.angebot - 3679728) < 1, 'Referenzfall A: Laufzeitumsatz 3.679.728 €');
  ok((await pg.textContent('#status')).includes('3,68 Mio. €'), 'Kennzahl Angebot angezeigt');
  ok(!s.dirty, 'Beispiel unverändert');

  // Alle Ansichten zeichnen ohne Fehler
  const views = ['start', 'projekt', 'kalender', 'schicht', 'preise', 'personal', 'overhead', 'capex', 'opex', 'miete', 'fremd', 'sopro', 'impl', 'zuschlaege', 'verteilung', 'preisblatt', 'pruefung', 'ueber'];
  for (const v of views) {
    await geh(v);
    const t = await pg.textContent('#main');
    ok(!t.includes('konnte nicht gezeichnet werden') && t.length > 100, 'Ansicht ' + v + ' zeichnet');
    for (const sel of ['tr.wahl']) { const z = await pg.$('#main ' + sel); if (z) { await z.click(); await pg.waitForTimeout(60); ok(!(await pg.textContent('#main')).includes('konnte nicht gezeichnet werden'), 'Detail in ' + v + ' zeichnet'); } }
  }
  await geh('preisblatt');
  const pb = await pg.textContent('#main');
  ok(pb.includes('16,33 €') && pb.includes('1,62 €') && pb.includes('16.029,23 €') && pb.includes('269.461,08 €'), 'Preisblatt zeigt die Preise des Referenzfalls');
  ok((await pg.$$('#main svg.kurve path, #main svg path')).length >= 2, 'Preis-Mengen-Kurve mit zwei Linien');

  // Prüfungen: zwei Satzabweichungen ohne Begründung sind gelb; Begründung nimmt sie heraus
  s = await st();
  const gelbSatz = s.pruef.filter((t) => /^gelb zuschlaege Sätze/.test(t));
  ok(gelbSatz.length === 2, 'Zwei Satzabweichungen ohne Begründung (Investitionen, Betrieb & Leasing)');
  ok(s.pruef.some((t) => /^info personal Lager FTE/.test(t)), 'Hinweis „wie Vorjahr“ dem Personal zugeordnet');
  await geh('zuschlaege');
  await tippe('[data-p="saetze.capex.begruendung"]', 'Höheres Risiko bei Sonderfahrzeugen');
  s = await st();
  ok(s.pruef.filter((t) => /^gelb zuschlaege Sätze/.test(t)).length === 1, 'Begründung nimmt die Abweichung aus den Prüfungen');
  ok(s.dirty && s.undo === 1, 'Änderung ist ungespeichert und rückgängig zu machen');

  // Satz ändern: Standardgewinn 6 % → 7 % erhöht das Angebot, Rückgängig stellt es wieder her
  const vor = s.angebot;
  await tippe('[data-p="saetze.standard.gewinn"]', '7');
  s = await st();
  ok(s.angebot > vor + 1000, 'Höherer Gewinnsatz erhöht den Laufzeitumsatz');
  const P2 = JSON.parse(JSON.stringify(B.projekt)); P2.saetze.standard.gewinn = 0.07; P2.saetze.capex.begruendung = 'Höheres Risiko bei Sonderfahrzeugen';
  ok(Math.abs(s.angebot - K.rechne(P2).laufzeitumsatz.angebot) < 0.005, 'Geänderter Laufzeitumsatz = Rechenkern mit derselben Änderung');
  await pg.keyboard.press('Control+z'); await pg.waitForTimeout(80);
  s = await st();
  ok(Math.abs(s.angebot - vor) < 0.005, 'Strg+Z stellt den Laufzeitumsatz wieder her');
  await pg.keyboard.press('Control+y'); await pg.waitForTimeout(80);
  ok(Math.abs((await st()).angebot - K.rechne(P2).laufzeitumsatz.angebot) < 0.005, 'Strg+Y wiederholt die Änderung');
  await pg.keyboard.press('Control+z'); await pg.waitForTimeout(80);

  // Verteilung über 100 % ist rot und sperrt die Freigabe nicht still
  await geh('verteilung');
  const vtFeld = await pg.$('#main input[data-p^="verteilung.p-lager.anteile."]');
  ok(!!vtFeld, 'Verteilung hat Eingaben für Lager');
  const vtPfad = await vtFeld.getAttribute('data-p'), vtAlt = await vtFeld.inputValue();
  await tippe('[data-p="' + vtPfad + '"]', '90');
  s = await st();
  ok(s.pruef.some((t) => /^rot verteilung Verteilung Lager ergibt/.test(t)), 'Verteilung über 100 % ist rot');
  ok((await pg.textContent('#fs-amp')).includes('Rot'), 'Qualitätsstatus Rot');
  await tippe('[data-p="' + vtPfad + '"]', vtAlt);
  ok(!(await st()).pruef.some((t) => /^rot /.test(t)), 'Zurückgesetzt: keine roten Prüfungen');

  // Speichern → Datei → Öffnen ergibt dieselbe Projektakte
  const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#btn-save')]);
  ok(/^referenzfall-a\.calc\.json$/.test(dl.suggestedFilename()), 'Dateiname aus der Projektbezeichnung');
  const datei = fs.readFileSync(await dl.path(), 'utf8'), L = S.lies(datei);
  ok(L.projekt && !L.fehler.length, 'Gespeicherte Datei ist eine gültige Projektakte');
  const imBrowser = await pg.evaluate(() => JSON.stringify(window.KALK_TEST.S.P));
  assert.deepStrictEqual(L.projekt, JSON.parse(imBrowser)); n++;
  ok(!(await st()).dirty, 'Nach dem Speichern nicht mehr „ungespeichert“');
  ok(L.projekt.saetze.capex.begruendung === 'Höheres Risiko bei Sonderfahrzeugen', 'Begründung in der Datei');

  // Neu, dann die Datei öffnen
  await pg.click('#dd-datei summary'); await pg.click('#dd-datei [data-act="neu"]'); await pg.waitForTimeout(120);
  s = await st();
  ok(s.view === 'projekt' && s.angebot === 0, 'Neue Kalkulation: leer, Schritt 1');
  await pg.setInputFiles('#file-open', { name: 'referenzfall-a.calc.json', mimeType: 'application/json', buffer: Buffer.from(datei) });
  await pg.waitForTimeout(200);
  s = await st();
  ok(Math.abs(s.angebot - R.laufzeitumsatz.angebot) < 0.005 && !s.dirty, 'Geöffnete Datei rechnet wie vorher');
  ok((await pg.textContent('#saved')).includes('referenzfall-a.calc.json'), 'Kopfzeile nennt die geöffnete Datei');

  // Fehlerhafte Datei: Dialog statt Absturz
  await pg.setInputFiles('#file-open', { name: 'kaputt.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"anderes"}') });
  await pg.waitForTimeout(120);
  ok(await pg.evaluate(() => document.querySelector('#dlg').open), 'Ungültige Datei: Dialog');
  ok((await pg.textContent('#dlg')).includes('keine Projektakte'), 'Dialog nennt den Grund');
  await pg.keyboard.press('Escape');

  // Entwurf überlebt das Neuladen
  await geh('kalender');
  await tippe('[data-p="kalender.urlaub"]', '28');
  await pg.reload(); await pg.waitForTimeout(200);
  s = await st();
  ok(s.dirty && s.view === 'kalender', 'Nach dem Neuladen: Entwurf mit ungespeicherter Änderung, gleiche Ansicht');
  ok(await pg.evaluate(() => window.KALK_TEST.S.P.kalender.urlaub === 28), 'Geänderter Wert im Entwurf');

  // Export als CSV
  const [csv] = await Promise.all([pg.waitForEvent('download'), pg.evaluate(() => document.querySelector('[data-act="csv-preisblatt"]').click())]);
  const c = fs.readFileSync(await csv.path(), 'utf8');
  ok(c.charCodeAt(0) === 0xfeff && c.includes('Preisbaustein;Art;Einheit') && c.includes('Wareneingang Palette'), 'Preisblatt als CSV mit BOM und Semikolon');
  const [cbd] = await Promise.all([pg.waitForEvent('download'), pg.evaluate(() => document.querySelector('[data-act="csv-cbd"]').click())]);
  ok(fs.readFileSync(await cbd.path(), 'utf8').split('\r\n').length > 10, 'Kostenausweis als CSV');

  // Schmales Fenster: nichts läuft seitlich heraus
  for (const w of [1280, 1024, 390]) {
    await pg.setViewportSize({ width: w, height: 860 }); await geh('zuschlaege');
    ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Kein seitliches Scrollen bei ' + w + ' px');
  }

  ok(!fehler.length, 'Keine Fehler in der Konsole: ' + fehler.join(' | '));
  await browser.close();
  console.log('Oberflächentest: ' + n + ' Prüfungen bestanden (Laufzeitumsatz ' + de(R.laufzeitumsatz.angebot) + ' €)');
})().catch((e) => { console.error(e); process.exit(1); });
