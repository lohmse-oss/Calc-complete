/* Preisbaustein Lagerung in der Verteilung (Nr. 89): Menge ist der Mittelbestand des Lagerplaners, ältere Bausteine mit den Stellplätzen
 * werden nur auf Knopfdruck umgestellt.      npm run build && node test/lagergeld-ui-test.js */
const path = require('path'), assert = require('assert');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('Playwright fehlt: Lagergeld-Test übersprungen (npm i -D playwright)'); process.exit(0); }
const UE = require('../src/uebernahme.js'), ULP = require('./daten/lp-uebergabe-beispiel.json');
let n = 0;
function ok(cond, text) { assert.ok(cond, text); n++; }

(async () => {
  const browser = await chromium.launch({ args: ['--lang=de-DE'] });
  const pg = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'de-DE' })).newPage();
  const fehler = []; pg.on('pageerror', (e) => fehler.push(e.message));
  await pg.addInitScript(() => { window.KALK_TEST = {}; });
  await pg.goto('file://' + path.join(__dirname, '..', 'dist', 'kalkulationstool.html'));
  await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('kalk-stufe', 'voll'); });
  await pg.reload();
  await pg.click('#main [data-act="beispiel"]'); await pg.waitForTimeout(500);
  const basis = await pg.evaluate(() => JSON.parse(JSON.stringify(window.KALK_TEST.S.P)));
  const lade = async (lager, dann) => {
    const P = UE.uebernimmLager(JSON.parse(JSON.stringify(basis)), Object.assign(JSON.parse(JSON.stringify(ULP)), { lager }), {}).projekt; if (dann) dann(P);
    await pg.evaluate((x) => window.KALK_TEST.aendere((p) => { Object.keys(p).forEach((k) => delete p[k]); Object.assign(p, x); }, 'Test'), P);
    await pg.evaluate(() => { location.hash = '#/verteilung'; window.dispatchEvent(new PopStateEvent('popstate')); }); await pg.waitForTimeout(250);
  };
  const karte = () => pg.evaluate(() => { const k = document.querySelector('.vt-lager'); return k ? k.textContent : ''; });
  const baustein = () => pg.evaluate(() => { const P = window.KALK_TEST.S.P, b = P.preise.find((x) => x.id === 'lp-lagerung'), a = window.PZKALK.zeitachse(P.zeitraum.sop, P.zeitraum.eop); return b && { name: b.name, je: a.jahre.map((j) => b.mengen[j] / a.monate[j]) }; });
  const alle = (b, v) => b.je.length > 0 && b.je.every((x) => Math.abs(x - v) < 0.5);

  await lade({ stellplaetze: 1518, bestand: 900, spitzenfaktorBestand: 1.2 });
  ok(/750 Paletten Mittelbestand/.test(await karte()), 'Karte nennt den Mittelbestand: ' + await karte());
  await pg.click('[data-act="vt-lager-pb"]'); await pg.waitForTimeout(250);
  const b = await baustein();
  ok(alle(b, 750) && b.name === 'Lagerung je belegtem Palettenplatz und Monat', 'angelegt mit 750 je Monat ' + JSON.stringify(b));
  ok(await karte() === '', 'danach keine Karte mehr');

  await lade({ stellplaetze: 1518, bestand: 900 });
  ok(/900 Paletten Bestand, ohne Spitzenfaktor/.test(await karte()), 'ohne Spitzenfaktor: Bestand, und es steht dabei');
  await pg.click('[data-act="vt-lager-pb"]'); await pg.waitForTimeout(250);
  ok(alle(await baustein(), 900), 'ohne Spitzenfaktor: 900 je Monat');

  const M = await pg.evaluate(() => { const P = window.KALK_TEST.S.P, a = window.PZKALK.zeitachse(P.zeitraum.sop, P.zeitraum.eop), m = {}; a.jahre.forEach((j) => { m[j] = Math.round(1518 * a.monate[j]); }); return m; });
  const alt = (m) => (P) => P.preise.push({ id: 'lp-lagerung', name: 'Lagerung je Palettenplatz und Monat', einheit: 'Palettenplatz × Monat', mengen: m });
  await lade({ stellplaetze: 1518, bestand: 900, spitzenfaktorBestand: 1.2 }, alt(M));
  ok(alle(await baustein(), 1518) && /1\.518 Stellplätzen statt 750/.test(await karte()), 'bestehender Baustein: unverändert, Umstellung angeboten');
  await pg.click('[data-act="vt-lager-mittel"]'); await pg.waitForTimeout(250);
  ok(alle(await baustein(), 750) && await karte() === '', 'umgestellt auf den Mittelbestand');
  await pg.keyboard.press('Control+z'); await pg.waitForTimeout(250);
  ok(alle(await baustein(), 1518), 'Umstellung lässt sich zurücknehmen');

  const eigen = Object.assign({}, M); eigen[Object.keys(M)[0]] += 1;
  await lade({ stellplaetze: 1518, bestand: 900, spitzenfaktorBestand: 1.2 }, alt(eigen));
  ok(await karte() === '', 'eigene Mengen: keine Umstellung angeboten');
  await lade({ stellplaetze: 1518 });
  ok(/nennt keinen Bestand/.test(await karte()) && !(await pg.$('.vt-lager button')), 'ohne Bestand: Hinweis statt Stellplätzen');
  assert.deepStrictEqual(fehler, []);
  await browser.close();
  console.log('Lagergeld: alle ' + n + ' Prüfungen bestanden');
})().catch((e) => { console.error(e); process.exit(1); });
