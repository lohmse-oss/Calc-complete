/* Oberfläche zu ENTSCHEIDUNGEN Nr. 77 bis 79: Staffel anlegen, Preisvorschläge ansehen und übernehmen. Aufruf: node test/preis-ui-test.js */
'use strict';
const path = require('path'), { chromium } = require('playwright'), A = require('./fall-a.js');
let n = 0, fails = 0;
function ok(b, t) { n++; if (!b) { fails++; console.log('FEHLER: ' + t); } }
(async () => {
  const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}), pg = await b.newPage({ viewport: { width: 1360, height: 900 } }), fehler = [];
  pg.setDefaultTimeout(5000); pg.on('pageerror', (e) => fehler.push(e.message)); await pg.addInitScript(() => { window.KALK_TEST = {}; });
  await pg.goto('file://' + path.join(__dirname, '../dist/kalkulationstool.html'));
  const warte = () => pg.waitForTimeout(200), P = () => pg.evaluate(() => JSON.parse(JSON.stringify(window.KALK_TEST.S.P))), U = () => pg.evaluate(() => window.KALK_TEST.S.R.laufzeitumsatz.angebot), pruef = () => pg.evaluate(() => window.KALK_TEST.S.pruef.map((p) => p.ampel + ' ' + p.text).join('\n'));
  const geh = async (v) => { await pg.evaluate((v) => { location.hash = '#/' + v; window.dispatchEvent(new PopStateEvent('popstate')); }, v); await warte(); };
  const lade = async (F) => { await pg.setInputFiles('#file-open', { name: 'a.calc.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(F)) }); await warte(); const w = await pg.$('#dlg button.prim'); if (w && await w.isVisible()) { await w.click(); await warte(); } };
  const F = A.projekt(); F.gpMindest = 0.15; F.nachkommastellen = 2; F.zielvorgaben = [{ id: 'z', art: 'obergrenze', preisbaustein: 'pb1', wert: 15, quelle: 'RFQ' }]; await lade(F);
  await pg.click('[data-act="stufe"][data-s="voll"]'); await warte();

  await geh('vorschlaege');
  ok(/über der Obergrenze/.test(await pg.innerText('#vs-rundung')), 'Rundung über der Obergrenze benannt');
  await pg.selectOption('[data-rundung="pb2"]', '1|auf'); await warte(); let p = await P(); ok(p.preise[1].nachkommastellen === 1 && p.preise[1].rundung === 'auf', 'Rundung übernommen');
  await pg.click('[data-act="vs-regel"][data-r="jahr"]'); await warte(); ok((await P()).preisregel === 'jahr', 'Preisregel gewählt'); await pg.click('[data-act="vs-regel"][data-r="festpreis"]'); await warte();
  await pg.click('[data-act="vs-struktur"]'); await warte(); p = await P(); ok(p.preise[0].preisVonHand === 15 && /Preisstruktur/.test(p.preise[0].begruendung), 'Preisstruktur übernommen');
  await lade(F); await geh('vorschlaege'); await pg.selectOption('#vs-id', 'pb2'); await warte(); await pg.click('[data-act="vs-staffel"]'); await pg.waitForTimeout(500);
  ok((await pg.$$('#vs-staffel tr[data-st-art]')).length === 4, 'heute und drei Arten'); await pg.click('[data-act="vs-staffel-nimm"][data-art="gesamt"]'); await warte();
  p = await P(); ok(p.preise[1].staffel.stufen.length === 3 && p.preise[1].staffel.stufen.every((s) => Math.abs(s.preis * 100 - Math.round(s.preis * 100)) < 1e-6), 'Staffel mit zwei Nachkommastellen');
  ok(/bitte neu rechnen/.test(await pg.innerText('#vs-staffel')), 'Vorschlag nach Änderung nicht mehr übernehmbar');

  await geh('preise'); if (!(await pg.$('#st-grenzen'))) { await pg.click('tr.wahl[data-id="pb2"] td'); await warte(); }
  ok((await pg.$$('#st-grenzen tbody tr')).length === 2, 'Rechnung an zwei Grenzen'); ok(/Rechnung fällt um/.test(await pg.innerText('#st-grenzen')), 'Sprung nach unten benannt');
  const u0 = await U(); await pg.fill('[aria-label="Preis Stufe 2"]', '2,005'); await pg.press('[aria-label="Preis Stufe 2"]', 'Tab'); await warte(); ok(await U() !== u0, 'Stufenpreis rechnet'); ok(/gelb .*Staffelpreis 2 2,005 € hat mehr als 2 Nachkommastellen/.test(await pruef()), 'Hinweis auf zu viele Stellen');
  await pg.click('[data-act="staffel-stufe"]'); await warte(); ok((await P()).preise[1].staffel.stufen.length === 4, 'Stufe dazu');
  await pg.fill('[aria-label="Stufe 3 ab Menge"]', '10'); await pg.press('[aria-label="Stufe 3 ab Menge"]', 'Tab'); await warte(); ok(/rot .*beginnt nicht über/.test(await pruef()), 'falsche Grenze ist ein Fehler');
  await pg.click('[data-act="staffel-weg"]'); await warte(); ok(!(await P()).preise[1].staffel, 'Staffel entfernt'); await pg.click('[data-act="staffel-neu"]'); await warte(); ok((await P()).preise[1].staffel.stufen.length === 1, 'Staffel angelegt');
  await geh('angebot'); ok(/ab 0 .*€ \(Gesamtmenge, je Jahr\)/.test(await pg.innerText('.angebot')), 'Preisanlage nennt die Staffel');
  ok(!fehler.length, 'keine Laufzeitfehler: ' + fehler.join('; ')); await b.close();
  console.log('preis-ui-test: ' + (n - fails) + '/' + n + ' bestanden'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FEHLER: ' + e.message); process.exit(1); });
