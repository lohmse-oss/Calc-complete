/* Datumstest: Datumsfelder lassen sich Taste für Taste füllen (src/app/02d-datumsfeld.js), im Browser (Playwright, Chromium).
 *   npm run build && npm run test:datum
 * Chrome und Edge melden beim Tippen nach jeder Ziffer ein fertiges Datum. Wurde der Wert sofort übernommen, zeichnete das Werkzeug
 * neu und die Eingabe sprang zurück in den Tag: Ein Jahr wie 2035 ließ sich nicht tippen. Geprüft mit deutscher Browsersprache
 * (TT.MM.JJJJ): Tag, Monat und Jahr Taste für Taste, Übernahme beim Verlassen und mit Enter, ein leeres Feld (Vergabe). */
const path = require('path'), assert = require('assert');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('Playwright fehlt: Datumstest übersprungen (npm i -D playwright)'); process.exit(0); }
const URL = 'file://' + path.join(__dirname, '..', 'dist', 'kalkulationstool.html');

let n = 0;
function ok(cond, text) { assert.ok(cond, text); n++; }

// Klick auf den Tag, kurze Pause wie ein Mensch, dann Ziffer für Ziffer; liefert die Werte nach jeder Taste
async function tippe(pg, sel, ziffern) {
  const el = await pg.$(sel); await el.scrollIntoViewIfNeeded();
  const r = await el.boundingBox(); await pg.mouse.click(r.x + 12, r.y + r.height / 2); await pg.waitForTimeout(250);
  const werte = [];
  for (const k of ziffern) { await pg.keyboard.press(k); await pg.waitForTimeout(80); werte.push(await pg.$eval(sel, (e) => e.value)); }
  return werte;
}

(async () => {
  const browser = await chromium.launch({ args: ['--lang=de-DE'], env: Object.assign({}, process.env, { LANG: 'de_DE.UTF-8', LANGUAGE: 'de' }) });
  const pg = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'de-DE' })).newPage();
  const fehler = []; pg.on('pageerror', (e) => fehler.push(e.message));
  await pg.addInitScript(() => { window.KALK_TEST = {}; });
  await pg.goto(URL);
  await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('kalk-stufe', 'voll'); });
  await pg.reload();
  await pg.click('#main [data-act="beispiel"]'); await pg.waitForTimeout(800);
  await pg.evaluate(() => { location.hash = '#/projekt'; window.dispatchEvent(new PopStateEvent('popstate')); }); await pg.waitForTimeout(400);
  const Z = () => pg.evaluate(() => window.KALK_TEST.S.P.zeitraum);

  // Ende zuerst: ein Start nach dem bisherigen Ende wäre fachlich falsch
  let w = await tippe(pg, '#f-zeitraum-eop', '31122040');
  ok(w[w.length - 1] === '2040-12-31', 'Ende 31.12.2040 Taste für Taste getippt (' + w.join(' | ') + ')');
  await pg.keyboard.press('Enter'); await pg.waitForTimeout(400);
  ok((await Z()).eop === '2040-12-31', 'Enter übernimmt das Ende');
  // Investitionen über die ganze Laufzeit gehen mit, befristete bleiben
  const cx = (f, a) => pg.evaluate(f, a), setz = async (w) => { await pg.fill('#f-zeitraum-eop', w); await pg.keyboard.press('Enter'); await pg.waitForTimeout(400); };
  await cx(() => window.KALK_TEST.aendere((P) => { const j = window.KALK_TEST.S.R.jahre; P.capex = [{ id: 'cx-a', name: 'A', preis: 1000, menge: 1, vonJahr: j[0], bisJahr: j[j.length - 1] }, { id: 'cx-b', name: 'B', preis: 1000, menge: 1, vonJahr: j[0], bisJahr: j[1] }]; }, 'Test'));
  const vorCx = await cx(() => window.KALK_TEST.S.P.capex.map((c) => c.bisJahr)); await setz('2041-12-31'); const nachCx = await cx(() => window.KALK_TEST.S.P.capex.map((c) => c.bisJahr));
  ok(vorCx[0] === 2040 && nachCx[0] === 2041 && nachCx[1] === vorCx[1], 'Laufzeit verlängert: Abschreibung über die Laufzeit geht mit (' + vorCx + ' → ' + nachCx + ')');

  w = await tippe(pg, '#f-zeitraum-sop', '15062035');
  ok(w[w.length - 1] === '2035-06-15', 'Start 15.06.2035 Taste für Taste getippt (' + w.join(' | ') + ')');
  ok(w.slice(4).every((x) => /-06-15$/.test(x)), 'beim Tippen des Jahrs bleiben Tag und Monat stehen');
  ok((await Z()).sop !== '2035-06-15', 'während des Tippens ist noch nichts übernommen');
  await pg.mouse.click(700, 15); await pg.waitForTimeout(400);
  ok((await Z()).sop === '2035-06-15' && await pg.$eval('#f-zeitraum-sop', (e) => e.value) === '2035-06-15', 'beim Verlassen übernommen, das Feld zeigt den Wert nach dem Neuzeichnen');

  // Kurzschreibweisen; ein unmögliches Datum lässt den alten Wert stehen
  for (const [t, soll] of [['1.4.36', '2036-04-01'], ['2/5/2036', '2036-05-02'], ['010636', '2036-06-01'], ['3.8.', '2036-08-03'], ['31.2.36', '2036-08-03']]) {
    await tippe(pg, '#f-zeitraum-sop', t); await pg.keyboard.press('Enter'); await pg.waitForTimeout(300);
    ok((await Z()).sop === soll && await pg.$eval('#f-zeitraum-sop', (e) => e.type + e.value) === 'date' + soll, '„' + t + '“ = ' + soll + ' (ist ' + (await Z()).sop + ')');
  }

  if (await pg.$('#f-zeitraum-vergabe')) {
    await pg.click('[data-info="zeit"] > summary');
    w = await tippe(pg, '#f-zeitraum-vergabe', '01032027');
    await pg.mouse.click(700, 15); await pg.waitForTimeout(400);
    ok(await pg.$eval('#f-zeitraum-vergabe', (e) => e.value) === '2027-03-01', 'leeres Feld (Vergabe): 01.03.2027 getippt und übernommen (' + w.join(' | ') + ')');
  }
  ok(fehler.length === 0, 'keine Fehler in der Konsole ' + fehler.join(' | '));
  await browser.close();
  console.log('Datumstest: ' + n + ' Prüfungen bestanden');
})().catch((e) => { console.error(e); process.exit(1); });
