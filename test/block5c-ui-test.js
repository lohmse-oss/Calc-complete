/* Oberfläche zu ENTSCHEIDUNGEN Nr. 68 bis 75: Vorschläge der Planung, Planungsannahmen, Zielvorgaben, NL-Umlage, Lohnkosten, Plan-GuV,
 * Kosten am Vertragsende. Aufruf: node test/block5c-ui-test.js */
'use strict';
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), A = require('./fall-a.js'), K = require('../src/kalk-kern.js');
let n = 0, fails = 0;
function ok(b, t) { n++; if (!b) { fails++; console.log('FEHLER: ' + t); } }
(async () => {
  const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}), pg = await b.newPage({ viewport: { width: 1360, height: 900 } }), fehler = [];
  pg.setDefaultTimeout(5000);
  pg.on('pageerror', (e) => fehler.push(e.message)); await pg.addInitScript(() => { window.KALK_TEST = {}; });
  await pg.goto('file://' + path.join(__dirname, '../dist/kalkulationstool.html'));
  const datei = (P) => ({ name: 'a.calc.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(P)) }), warte = () => pg.waitForTimeout(200);
  const geh = async (v) => { await pg.evaluate((v) => { location.hash = '#/' + v; window.dispatchEvent(new PopStateEvent('popstate')); }, v); await warte(); };
  const P = () => pg.evaluate(() => JSON.parse(JSON.stringify(window.KALK_TEST.S.P))), gelb = () => pg.evaluate(() => window.KALK_TEST.S.pruef.filter((p) => p.ampel === 'gelb').map((p) => p.text));
  const F = A.projekt(); F.zielmarge = 0.08; await pg.setInputFiles('#file-open', datei(F)); await warte();

  // Planung: Land, Region, Stunden je Tag aus einer echten Übergabe
  const U = JSON.parse(fs.readFileSync(path.join(__dirname, 'daten/pzt-uebergabe-beispiel-pause.json'), 'utf8')); U.betrieb.land = 'DE'; U.betrieb.region = 'BY'; U.pause.schichtzeit = 7.8;
  await pg.setInputFiles('#file-ue', { name: 'pzt-uebergabe.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(U)) }); await pg.waitForTimeout(300);
  for (let i = 0, z = await pg.$$eval('#dlg [data-ue-lg]', (l) => l.length); i < z; i++) { const e = pg.locator('#dlg [data-ue-lg]').nth(i); if (!(await e.inputValue())) { await e.fill('6'); await e.press('Tab'); await pg.waitForTimeout(60); } }
  await pg.click('#dlg button.prim'); await warte();
  let p = await P(); const b0 = p.quellen && p.quellen.prozesszeitentool && p.quellen.prozesszeitentool.betrieb;
  ok(b0 && b0.land === 'DE' && b0.region === 'BY', 'Übernahme merkt sich Land und Region (' + JSON.stringify(b0) + ')');
  let g = await gelb(); ok(g.some((t) => /^Feiertage: Das Prozesszeitentool plant mit DE-BY/.test(t)), 'Feiertage unter „Zu prüfen“'); ok(g.some((t) => /^Stunden je Tag: Kalkulation 8,00 h/.test(t)), 'Stunden je Tag unter „Zu prüfen“ (' + g.join(' | ') + ')');
  await geh('kalender'); await pg.click('[data-act="kal-pzt"]'); await warte(); p = await P();
  ok(p.kalender.land === 'DE' && p.kalender.region === 'BY' && Object.keys(p.kalender.feiertage).length > 0, 'Land, Region und Feiertage übernommen'); ok(!(await pg.$('[data-act="kal-pzt"]')), 'Vorschlag danach weg');

  // Planungsannahmen
  await pg.setInputFiles('#file-open', datei(F)); await warte();
  const w = await pg.$('#dlg button.prim'); if (w && await w.isVisible()) { await w.click(); await warte(); }
  await geh('projekt'); ok(await pg.$$eval('#annahmen-karte [data-act="an-ok"]', (l) => l.length) === 2, 'zwei offene Startwerte'); await pg.click('[data-act="an-alle"]'); await pg.fill('#an-von', 'Controlling'); await pg.click('#dlg button.prim'); await warte();
  p = await P(); ok(p.annahmen && p.annahmen.urlaub.von === 'Controlling' && p.annahmen.urlaub.wert === 30, 'bestätigt mit Person und Wert'); ok(!(await gelb()).some((t) => /Planungsannahme/.test(t)), 'Prüfung erledigt');

  // Zielvorgabe: Lücke sichtbar, Preis unverändert
  const preis = () => pg.evaluate(() => window.KALK_TEST.S.R.laufzeitumsatz.angebot), vor = await preis();
  await geh('ziele'); await pg.click('[data-act="ziel-neu"]'); await warte(); await pg.fill('[id="f-zielvorgaben-0-wert"], [data-p*="zielvorgaben"][data-p*="wert"]', '3000000'); await pg.keyboard.press('Tab'); await warte();
  ok(/−/.test(await pg.textContent('#main')) && (await pg.textContent('#main')).includes('Lücke zum Angebot'), 'Lücke zum Angebot'); ok(await preis() === vor, 'Angebotspreis bleibt');

  // NL-Umlage
  await geh('zuschlaege'); await pg.fill('#f-nlVorschlag-managementkosten', '500000'); await pg.keyboard.press('Tab'); await warte(); await pg.fill('#f-nlVorschlag-umsatz', '10000000'); await pg.keyboard.press('Tab'); await warte();
  await pg.click('[data-act="nl-setzen"]'); await warte(); const nl = (await P()).saetze.standard.nl; ok(nl > 0.03 && nl < 0.05, 'NL-Satz angesetzt (' + nl + ')');

  // Lohnkosten gegen den Kern
  await geh('lohnkosten'); await pg.selectOption('#lm-jahr', '2028'); await warte();
  const soll = await pg.evaluate(() => { const R = window.KALK_TEST.S.R, x = R.personal[0], z = x.jahre[2028]; return x.preis[2028].umsatzMitV / (z.kosten / z.agLohnStunde); });
  const ist = await pg.$eval('[data-lmz="verkauf"] td:nth-child(2)', (e) => +e.textContent.replace('.', '').replace(',', '.')); ok(Math.abs(ist - soll) < 0.01, 'Verkaufssatz wie im Kern (' + ist + ' / ' + soll + ')');
  await pg.selectOption('#lm-fn', { index: 1 }); await warte(); ok(await pg.$$eval('#lm-tabelle thead th', (l) => l.length) === 5, 'eine Funktion: drei Jahre und Laufzeit');

  // Kosten am Vertragsende, Verteilung und Plan-GuV
  await geh('impl'); await pg.click('[data-act="ab-neu"]'); await warte(); await pg.fill('[id="f-implementierung-abschluss-posten-0-kosten"], [data-p*="abschluss"][data-p*="kosten"]', '40000'); await pg.keyboard.press('Tab'); await warte();
  ok(await pg.evaluate(() => window.KALK_TEST.S.R.kostentraeger.some((k) => k.id === 'abschluss' && k.preis > 40000)), 'Einmalpreis am Vertragsende');
  await geh('verteilung'); ok(!(await gelb()).some((t) => /ohne Verteilung/.test(t)), 'Einmalpreis braucht keine Verteilung');
  await geh('summary'); ok((await pg.textContent('#guv-karte')).includes('Kontrollen stimmen'), 'Kontrollen der Plan-GuV');
  for (const v of ['preisbausteine', 'personal', 'overhead', 'capex', 'verteilung', 'staende']) await geh(v);
  ok(fehler.length === 0, 'keine Fehler in der Konsole ' + fehler.join(' | '));
  await b.close(); console.log(fails ? fails + ' von ' + n + ' Prüfungen fehlgeschlagen' : 'Block 5c Oberfläche: alle ' + n + ' Prüfungen bestanden'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
