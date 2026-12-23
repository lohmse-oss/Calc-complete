/* Zahlenfelder und Prüfungen im Browser (Playwright, Chromium), Taste für Taste.
 *   npm run build && node test/zahl-test.js
 * Tausenderpunkte: 30.000 mit angehängter 0 ist 300.000. Rechnen im Feld (src/pzt/zahl.js). Lohngruppe ohne Stundenlohn sperrt die
 * Freigabe, Geräte ohne Preis und eine nicht machbare Lagerplanung stehen in den Prüfungen. */
const path = require('path'), assert = require('assert');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('Playwright fehlt: Zahlentest übersprungen (npm i -D playwright)'); process.exit(0); }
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
  const geh = async (v) => { await pg.evaluate((x) => { location.hash = '#/' + x; window.dispatchEvent(new PopStateEvent('popstate')); }, v); await pg.waitForTimeout(200); };
  const hole = (p) => pg.evaluate((q) => q.split('.').reduce((o, k) => (o === undefined || o === null ? undefined : o[k]), window.KALK_TEST.S.P), p);
  const setze = (fn, a) => pg.evaluate(([f, x]) => window.KALK_TEST.aendere(new Function('P', 'a', f).bind(null), 'Test') || x, [fn, a]);
  const tippe = async (sel, tasten, anhaengen) => {
    await pg.click(sel); await pg.keyboard.press(anhaengen ? 'End' : 'Control+A');
    for (const t of tasten) await pg.keyboard.press(t);
    await pg.keyboard.press('Tab'); await pg.waitForTimeout(150);
  };

  // ── Mengen ──
  await geh('preise');
  const M = await pg.evaluate(() => { const e = [...document.querySelectorAll('#main input[data-p*=".mengen."]')].find((x) => x.offsetParent && !x.disabled); return e.getAttribute('data-p'); });
  const m = '#main input[data-p="' + M + '"]';
  await tippe(m, '30.000'); ok(await hole(M) === 30000 && await pg.inputValue(m) === '30.000', '30.000 getippt (ist ' + await hole(M) + ')');
  await tippe(m, '0', true); ok(await hole(M) === 300000 && await pg.inputValue(m) === '300.000', '0 angehängt: 300.000 (ist ' + await hole(M) + ')');
  await pg.click(m); ok(await pg.inputValue(m) === '300000', 'im Feld ohne Tausenderpunkte');
  await pg.keyboard.press('Escape'); await pg.keyboard.press('Tab'); await pg.waitForTimeout(100); ok(await pg.inputValue(m) === '300.000' && await hole(M) === 300000, 'verlassen ohne Änderung: wieder mit Punkten');
  await tippe(m, ['Backspace', 'Backspace'], true); ok(await hole(M) === 3000, 'zwei Ziffern gelöscht: 3.000');
  for (const [t, soll] of [['=10*3', 30], ['12:4', 3], ['1.000+500', 1500], ['+10%', 1650], [':2', 825]]) { await tippe(m, t); ok(Math.abs(await hole(M) - soll) < 1e-9, '„' + t + '“ = ' + soll + ' (ist ' + await hole(M) + ')'); }
  await tippe(m, '1.5'); ok(await hole(M) === 825 && /nicht eindeutig/.test(await pg.textContent('#toast')) && await pg.$eval(m, (e) => e.classList.contains('fehl')), '1.5 als Menge: abgelehnt, der alte Wert bleibt');
  await tippe(m, '4000'); ok(await hole(M) === 4000, 'danach gültig');
  await geh('zuschlaege');
  const st = '#main input[data-p="saetze.standard.gewinn"]';
  await tippe(st, '6%+2%'); ok(Math.abs(await hole('saetze.standard.gewinn') - 0.08) < 1e-12, 'Prozentfeld: 6 % + 2 % = 8 % (ist ' + await hole('saetze.standard.gewinn') + ')');

  // ── Lohngruppe ohne Stundenlohn ──
  await geh('kalender');
  const T = await pg.evaluate(() => { const P = window.KALK_TEST.S.P, lg = P.personal.find((f) => f.herkunft !== 'fremd').lg; return [...document.querySelectorAll('#main input[data-p^="lohn.tarif.' + lg + '"]')][0].getAttribute('data-p'); });
  const t = '#main input[data-p="' + T + '"]', satz = await hole(T);
  await tippe(t, '0');
  const z = await pg.evaluate(() => ({ stufe: window.KALK_TEST.S.R.ueberleitung.freigabe.stufe, b: window.KALK_TEST.S.pruef.filter((c) => /ohne Stundenlohn/.test(c.text)) }));
  ok(z.stufe === 'gesperrt' && z.b.length === 1 && z.b[0].ampel === 'rot' && z.b[0].feld === T && z.b[0].reg === 'kalender', '0 €/h: Fehler mit Sprung zum Tarif, Freigabe gesperrt ' + JSON.stringify(z));
  ok(await pg.$eval(t, (e) => e.getAttribute('aria-invalid')) === 'true', 'das Tariffeld ist als Fehler markiert');
  await tippe(t, String(satz).replace('.', ','));
  ok(await pg.evaluate(() => !window.KALK_TEST.S.pruef.some((c) => /ohne Stundenlohn/.test(c.text))), 'mit Stundenlohn ist der Fehler weg');

  // ── Gerät ohne Preis, nicht machbare Lagerplanung ──
  const U = JSON.parse(JSON.stringify(ULP));
  U.machbarkeit = { machbar: false, gruende: [{ code: 'X', text: 'Halle zu klein' }], plaetze: { regal: { benoetigt: 500, vorhanden: 380, fehlend: 120 }, block: { benoetigt: 0, vorhanden: 0, fehlend: 0 } } };
  U.hinweise = ['Anzahl der Flurförderzeuge fehlt', 'Miete der Halle ist nicht angegeben (0 €/m²); die Kalkulation übernimmt nur die Fläche'];
  const L = UE.uebernimmLager(await pg.evaluate(() => window.KALK_TEST.S.P), U, { zeit: '2026-12-23T08:00:00.000Z' }).projekt;
  L.positionen.push({ id: 'g1', name: 'Handscanner', block: 'opex', art: 'leasing', menge: 4, pzt: 'eq-1' });
  await setze('Object.keys(P).forEach((k) => delete P[k]); Object.assign(P, JSON.parse(' + JSON.stringify(JSON.stringify(L)) + '));'); await geh('pruefung');
  const b = await pg.evaluate(() => window.KALK_TEST.S.pruef.map((c) => ({ a: c.ampel, t: c.text, f: c.feld })));
  ok(b.some((c) => c.a === 'gelb' && /Handscanner: Preis je Monat fehlt \(aus dem Prozesszeitentool/.test(c.t) && /^positionen\.\d+\.preisMonat$/.test(c.f)), 'Gerät ohne Preis: zu prüfen, mit Feld');
  ok(b.some((c) => c.a === 'gelb' && /Lagerplanung.* nicht machbar.*Regal: 120 von 500 Plätzen fehlen; Halle zu klein/.test(c.t)), 'nicht machbar mit Gründen in den Prüfungen');
  ok(b.some((c) => /Hinweise des Lagerplaners.*Anzahl der Flurförderzeuge fehlt/.test(c.t)), 'Hinweise des Lagerplaners in den Prüfungen');
  await geh('uebernahme');
  ok(/nicht machbar/.test(await pg.textContent('#main .quelle:has-text("Lagerplaner")')) && /2 Hinweise/.test(await pg.textContent('#main .cards')), 'Karte Lagerplaner zeigt Machbarkeit und Hinweise');
  const miete = async (wert) => { await setze('P.positionen.filter((x) => x.lp && x.block === "miete").forEach((x) => { x.preisMonat = ' + wert + '; });'); await geh('pruefung'); return pg.evaluate(() => window.KALK_TEST.S.pruef.map((c) => c.text).filter((t) => /Hinweise des Lagerplaners/.test(t)).join()); };
  const ohne = await miete('undefined'), mit = await miete('5');
  ok(/Miete der Halle/.test(ohne) && !/Miete der Halle/.test(mit) && /Anzahl der Flurförderzeuge fehlt/.test(mit), 'Hinweis auf die Miete entfällt, sobald die Kalkulation sie führt');

  ok(fehler.length === 0, 'keine Fehler in der Konsole ' + fehler.join(' | '));
  await browser.close();
  console.log('Zahlentest: ' + n + ' Prüfungen bestanden');
})().catch((e) => { console.error(e); process.exit(1); });
