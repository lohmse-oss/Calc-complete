/* Oberfläche zu ENTSCHEIDUNGEN Nr. 102 bis 106: Ist-Kosten, Deckung je Preisbaustein, Strom je Gerätestunde, Bereiche, Kennzahlen,
 * Vorlagen und Gültigkeit der Preise. Aufruf: node test/block4-ui-test.js [Ordner für Bilder] */
'use strict';
const path = require('path'), { chromium } = require('playwright'), A = require('./fall-a.js');
let n = 0, fails = 0;
function ok(b, t) { n++; if (!b) { fails++; console.log('FEHLER: ' + t); } }
(async () => {
  const bilder = process.argv[2], b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}), pg = await b.newPage({ viewport: { width: 1360, height: 900 } }), fehler = [];
  pg.setDefaultTimeout(5000); pg.on('pageerror', (e) => fehler.push(e.message)); await pg.addInitScript(() => { window.KALK_TEST = {}; });
  await pg.goto('file://' + path.join(__dirname, '../dist/kalkulationstool.html'));
  const warte = () => pg.waitForTimeout(200), geh = async (v) => { await pg.evaluate((v) => { location.hash = '#/' + v; window.dispatchEvent(new PopStateEvent('popstate')); }, v); await warte(); };
  const P = () => pg.evaluate(() => JSON.parse(JSON.stringify(window.KALK_TEST.S.P))), texte = (a) => pg.evaluate((a) => window.KALK_TEST.S.pruef.filter((p) => p.ampel === a).map((p) => p.text), a);
  const bild = async (name, sel) => { if (bilder) await (sel ? pg.locator(sel).first() : pg).screenshot({ path: path.join(bilder, name + '.png') }); };
  const F = A.projekt(), js = [2028, 2029, 2030], je = (v) => js.reduce((o, j) => { o[j] = v; return o; }, {});
  const st = F.positionen.find((x) => x.art === 'leasing') || F.positionen[0]; Object.assign(st, { block: 'opex', art: 'leasing', pzt: 'eq-1', einsatzstunden: je(3000) });
  F.personal[0].bereiche = ['Werk Nord', 'Werk Süd']; F.personal[0].bereichStunden = je({ 'Werk Nord': 3000, 'Werk Süd': 1000 });
  await pg.setInputFiles('#file-open', { name: 'a.calc.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(F)) }); await warte();

  // Bereiche
  await geh('personal'); ok((await pg.$$('#bereich-karte tr[data-wert="kosten"]')).length === 3, 'zwei Bereiche und „ohne Bereich“'); await bild('bereiche', '#bereich-karte');
  // Strom je Gerätestunde: Gerät steht zur Wahl
  await geh('opex'); await pg.click('[data-act="pos-neu"]'); await warte(); const i = (await P()).positionen.length - 1;
  await pg.selectOption('#f-positionen-' + i + '-bezug', 'nutzung'); await warte(); await pg.selectOption('#f-positionen-' + i + '-bezugsgroesse', st.id); await warte();
  await pg.fill('#f-positionen-' + i + '-preisMonat', '0,2'); await pg.keyboard.press('Tab'); await warte(); await bild('strom');
  ok((await P()).positionen[i].bezugsgroesse === st.id, 'Gerät als Bezug der Position'); ok(await pg.evaluate((i) => window.KALK_TEST.S.R.positionen[i].kosten[2029], i) === 600, '3.000 h × 1 × 0,20 €');
  // Ist-Kosten: Haken nur bei Kosten + Handling
  await geh('zuschlaege'); ok(!(await pg.$('.ist-satz')), 'ohne Handling kein Haken'); await pg.selectOption('[data-satzart="saetze.opex"]', 'handling'); await warte();
  await pg.check('.ist-satz input'); await warte(); ok((await P()).saetze.opex.istkosten === true, 'Haken gespeichert'); await bild('zuschlaege');
  ok((await pg.textContent('#main')).includes('Prozesszeitentool'), 'Regiesatz nennt die Quelle der Stunden');
  await pg.selectOption('[data-satzart="saetze.opex"]', 'std'); await warte(); ok(!((await P()).saetze.opex || {}).istkosten, 'Haken geht mit dem Handling');
  // Deckung
  await geh('preisblatt'); ok((await pg.$$('#deckung-bausteine tbody tr')).length > 0 && /fehlt bei ?70/.test(await pg.textContent('#deckung-bausteine')), 'Deckung je Preisbaustein'); await bild('deckung', '#deckung-bausteine');
  ok(await pg.evaluate(() => { const t = document.querySelector('#deckung-bausteine .tw'); return t.scrollWidth <= t.clientWidth + 1; }), 'Tabelle ohne waagrechtes Rollen');
  await pg.setViewportSize({ width: 1366, height: 900 }); await pg.evaluate(() => { const k = document.querySelector('#status button'); if (k && document.querySelector('#status').clientWidth < 100) k.click(); }); await warte(); await bild('deckung-schmal');
  ok(await pg.evaluate(() => { const t = document.querySelector('#deckung-bausteine .tw'); return t.scrollWidth <= t.clientWidth + 1; }), 'auch mit offener Kennzahlenspalte');
  // Kennzahlen
  await geh('summary'); ok(/Umlagen \+ Risiko \+ Gewinn/.test(await pg.textContent('#kennzahlen-karte')), 'Kennzahlen je Jahr'); await pg.click('#kennzahlen-karte summary'); await bild('kennzahlen', '#kennzahlen-karte');
  // Vorlagen
  await geh('preise'); await pg.selectOption('[data-vorlage="abruf"]', { label: 'Umpacken' }); await warte(); const pb = (await P()).preise.slice(-1)[0];
  ok(pb.name === 'Umpacken' && pb.status === 'abruf' && pb.funktion && !(await pg.evaluate(() => window.KALK_TEST.S.R.gesperrt)), 'Abrufposition rechnet sofort'); await bild('abruf');
  await pg.evaluate(() => { const k = document.querySelector('[data-act="stufe"][data-s="voll"]'); if (k) k.click(); }); await warte();
  await geh('risiko'); await pg.selectOption('[data-vorlage="ereignis"]', { label: 'Mengeneinbruch' }); await warte(); await pg.selectOption('[data-vorlage="ereignis"]', { label: 'Fehler mit Folgekosten beim Kunden' }); await warte();
  ok((await P()).risiko.ereignisse.length === 2, 'Ereignisse aus Vorlagen'); ok((await texte('gelb')).some((t) => /^Ereignis ohne Wirkung/.test(t)), 'leere Ereignisse unter „Zu prüfen“'); await bild('risiko');
  ok(!(await texte('rot')).some((t) => /Ereignis/.test(t)), 'Vorlage sperrt nichts');
  { // Malus (Nr. 117): zwei Formen mit Anzahl je Jahr, Wechsel der Wirkung räumt die Werte auf
    const k = (await P()).risiko.ereignisse.length, feld = (n) => '[data-p="risiko.ereignisse.' + k + '.' + n + '"]';
    await pg.click('[data-act="ev-neu"]'); await warte(); await pg.selectOption(feld('wirkung'), 'malusAnteil'); await warte();
    let e = (await P()).risiko.ereignisse[k]; ok(e.satz === 0 && e.anzahl === 3 && !('betrag' in e), 'Malus vom Monatsumsatz: Anteil und Monate');
    await pg.fill(feld('satz'), '2'); await pg.press(feld('satz'), 'Tab'); await warte(); e = (await P()).risiko.ereignisse[k]; ok(Math.abs(e.satz - 0.02) < 1e-9, 'Anteil ohne Prozentzeichen eingegeben');
    await pg.selectOption(feld('wirkung'), 'malus'); await warte(); e = (await P()).risiko.ereignisse[k]; ok(e.betrag === 0 && e.anzahl === 3 && !('satz' in e), 'Malus je Vorfall: Betrag und Anzahl');
    ok(await pg.locator(feld('anzahl')).count() === 1, 'Anzahl je Jahr sichtbar'); await pg.click('[data-act="ev-weg"][data-k="' + k + '"]'); await warte();
  }
  // Preise gelten bis
  await geh('projekt'); await pg.evaluate(() => { document.querySelectorAll('details.fa-mehr').forEach((d) => { d.open = true; }); }); await pg.fill('#f-zeitraum-preiseBis', '2020-06-30'); await pg.keyboard.press('Tab'); await warte();
  ok((await texte('gelb')).some((t) => /^Die Preise galten bis 30\.06\.2020/.test(t)), 'abgelaufene Frist gemeldet'); await geh('angebot'); ok(/Preise gelten bis\s*30\.06\.2020/.test(await pg.textContent('.angebot')), 'Frist in der Preisanlage'); await bild('angebot');
  ok(!fehler.length, 'keine Skriptfehler: ' + fehler.join(' | '));
  await b.close(); console.log(fails ? fails + ' von ' + n + ' fehlgeschlagen' : 'Block 4 Oberfläche: ' + n + ' Prüfungen bestanden'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('ABBRUCH', e.message); process.exit(1); });
