/* Gestaltungstest: gemeinsame Gestaltung der Werkzeuge (ENTSCHEIDUNGEN Nr. 59 und 64) im Browser (Playwright, Chromium).
 *   npm run build && npm run test:gestaltung
 * Prüft: weiße Arbeitsfläche mit blauem Kopf und blauer Seitenleiste bei hellem und dunklem Systemschema, keine Marke und kein Bild im HTML, Schriftfolge beginnt mit Arial,
 * Hinweise im weißen Kasten mit schwarzer Schrift, Statuswörter „Fehler / Zu prüfen / In Ordnung“, Druck auf weißem Papier. */
const path = require('path'), fs = require('fs'), assert = require('assert'), crypto = require('crypto');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('Playwright fehlt: Gestaltungstest übersprungen (npm i -D playwright)'); process.exit(0); }
const { baue } = require('../build.js');
const DATEI = path.join(__dirname, '..', 'dist', 'kalkulationstool.html'), URL = 'file://' + DATEI;

let n = 0;
function ok(cond, text) { assert.ok(cond, text); n++; }
const BLAU = 'rgb(39, 52, 138)', WEISS = 'rgb(255, 255, 255)', SCHWARZ = 'rgb(0, 0, 0)', DUNKEL = 'rgb(27, 31, 36)';

(async () => {
  const html = fs.readFileSync(DATEI, 'utf8');
  assert.strictEqual(html, baue(), 'dist/kalkulationstool.html ist nicht aktuell: npm run build');
  // Firmenname: verglichen über den SHA-256 jedes Worts, damit der Name nicht im öffentlichen Quelltext steht.
  const FIRMA = 'fb4655d3aee5b4cc58b4ae2dba995c117de6221812b872adb6efa9bbcaff07ee';
  const woerter = new Set(html.toLowerCase().split(/[^a-z0-9äöüß]+/));
  ok(![...woerter].some((w) => crypto.createHash('sha256').update(w).digest('hex') === FIRMA), 'kein Firmenname im HTML');
  ok(!/<img\b|logo/i.test(html), 'kein Logo und kein Bild im HTML');
  // Schriften nur über --ff (Arial, Helvetica, sans-serif) oder geerbt; keine weitere Schrift im Stylesheet
  const schriften = (html.match(/font(?:-family)?:[^;}]*/g) || []).filter((d) => !/var\(--ff\)|:\s*inherit/.test(d));
  ok(schriften.length === 0 && /--ff: Arial, Helvetica, sans-serif;/.test(html), 'Schriftfolge nur Arial, Helvetica, sans-serif ' + JSON.stringify(schriften));

  const browser = await chromium.launch();
  for (const schema of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: schema });
    const pg = await ctx.newPage();
    const fehler = [];
    pg.on('console', (m) => { if (m.type() === 'error') fehler.push(m.text()); });
    pg.on('pageerror', (e) => fehler.push(e.message));
    await pg.addInitScript(() => { window.KALK_TEST = {}; });
    await pg.goto(URL);
    await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('kalk-stufe', 'voll'); });
    await pg.reload();
    const stil = (sel, eig) => pg.evaluate(([s, e]) => getComputedStyle(document.querySelector(s))[e], [sel, eig]);

    ok(await stil('body', 'backgroundColor') === WEISS, schema + ': Arbeitsfläche weiß');
    for (const s of ['header.top', '.sidebar', '#app-footer']) ok(await stil(s, 'backgroundColor') === BLAU && await stil(s, 'color') !== DUNKEL, schema + ': ' + s + ' blau #27348A mit heller Schrift');
    ok(await stil('body', 'color') === DUNKEL, schema + ': dunkle Schrift');
    ok(/^Arial, Helvetica, sans-serif$/.test(await stil('body', 'fontFamily')), schema + ': Schriftfolge Arial, Helvetica, sans-serif');
    ok(await stil('#main', 'backgroundColor') === WEISS || await stil('#main', 'backgroundColor') === 'rgba(0, 0, 0, 0)', schema + ': Arbeitsbereich ohne eigene Fläche');
    ok((await pg.textContent('#fs-amp')).includes('Noch keine Eingaben'), schema + ': Status ohne Eingaben');

    // Hinweis (title) im weißen Kasten mit schwarzer Schrift, kein Browser-Tooltip daneben
    await pg.click('#main [data-act="beispiel"]'); await pg.waitForTimeout(150);
    const ziel = '#btn-save';
    ok(await pg.getAttribute(ziel, 'title') === null && !!(await pg.getAttribute(ziel, 'data-tip')), schema + ': title wird zu data-tip');
    await pg.hover(ziel); await pg.waitForTimeout(700);
    const k = await pg.evaluate(() => { const k = document.getElementById('tipp-kasten'), c = getComputedStyle(k); return { offen: !k.hidden && c.display !== 'none', bg: c.backgroundColor, fg: c.color, text: k.textContent }; });
    ok(k.offen && k.text.length > 0, schema + ': Hinweis erscheint beim Zeigen');
    ok(k.bg === WEISS && k.fg === SCHWARZ, schema + ': Hinweis weiß mit schwarzer Schrift ' + JSON.stringify(k));
    await pg.keyboard.press('Escape');
    ok(await pg.evaluate(() => document.getElementById('tipp-kasten').hidden), schema + ': Escape schließt den Hinweis');

    // Statuswörter: Fehler, Zu prüfen, In Ordnung – nie Farbwörter
    const status = () => pg.evaluate(() => document.querySelector('#fs-amp b').textContent);
    const s0 = await status();
    ok(['Zu prüfen', 'In Ordnung'].includes(s0), schema + ': Status des Beispiels als Wort (' + s0 + ')');
    await pg.evaluate(() => { location.hash = '#/verteilung'; window.dispatchEvent(new PopStateEvent('popstate')); }); await pg.waitForTimeout(80);
    const feld = await pg.$('#main input[data-p^="verteilung.p-lager.anteile."]'), pfad = await feld.getAttribute('data-p'), alt = await feld.inputValue();
    await pg.fill('[data-p="' + pfad + '"]', '90'); await pg.press('[data-p="' + pfad + '"]', 'Enter'); await pg.waitForTimeout(80);
    ok(await status() === 'Fehler', schema + ': Fehlerzustand heißt „Fehler“');
    ok(await pg.evaluate(() => !!document.querySelector('#main .pz.rot, #prf-liste .pz.rot') || !!document.querySelector('.fs-amp.amp-rot')), schema + ': Klasse rot bleibt (Daten und Klassen unverändert)');
    ok(!/\b(Rot|Gelb|Grün)\b/.test(await pg.textContent('#fs-amp')), schema + ': keine Farbwörter im Status');
    await pg.fill('[data-p="' + pfad + '"]', alt); await pg.press('[data-p="' + pfad + '"]', 'Enter'); await pg.waitForTimeout(80);
    ok(await status() === s0, schema + ': zurück zum Ausgangsstatus');

    // Zellen brechen nicht um; ein gekürzter Name zeigt den vollen Text im Hinweis
    await pg.setViewportSize({ width: 1024, height: 860 });
    await pg.evaluate(() => { location.hash = '#/capex'; window.dispatchEvent(new PopStateEvent('popstate')); }); await pg.waitForTimeout(150);
    const zelle = await pg.evaluate(() => { const td = [...document.querySelectorAll('#main table.tb tbody td.name')].find((e) => e.scrollWidth > e.clientWidth + 1); if (!td) return null; td.id = 'gekuerzt'; return { text: td.innerText.replace(/\s+/g, ' ').trim(), umbruch: getComputedStyle(td).whiteSpace }; });
    ok(!!zelle && zelle.umbruch === 'nowrap', schema + ': lange Namen gekürzt, ohne Umbruch ' + JSON.stringify(zelle));
    await pg.hover('#gekuerzt'); await pg.waitForTimeout(700);
    ok(await pg.evaluate(() => document.getElementById('tipp-kasten').textContent) === zelle.text, schema + ': gekürzter Name vollständig im Hinweis');
    await pg.mouse.move(0, 0); await pg.setViewportSize({ width: 1440, height: 900 });

    // Druck auf weißem Papier, Seitenleiste und Kopf ausgeblendet
    await pg.emulateMedia({ media: 'print' });
    ok(await stil('body', 'backgroundColor') === WEISS, schema + ': Druck auf Weiß');
    ok(await stil('body', 'color') !== WEISS, schema + ': Druckschrift dunkel');
    ok(await stil('header.top', 'display') === 'none', schema + ': Druck ohne Kopfleiste');
    await pg.emulateMedia({ media: 'screen' });
    ok(await stil('header.top', 'backgroundColor') === BLAU, schema + ': nach dem Druck Kopf wieder blau');

    ok(fehler.length === 0, schema + ': keine Fehler in der Konsole ' + JSON.stringify(fehler));
    await ctx.close();
  }
  await browser.close();
  console.log('Gestaltungstest: ' + n + ' Prüfungen bestanden');
})().catch((e) => { console.error(e); process.exit(1); });
