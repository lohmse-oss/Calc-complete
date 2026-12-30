/* Oberflächentest: Auswahl je Position, Verzicht und Überspringen bei der Übernahme (Nr. 107), Regalanlage (Nr. 108), Regiesätze in der
 * Angebotsunterlage (Nr. 109).   npm run build && node test/auswahl-ui-test.js */
const path = require('path'), fs = require('fs'), assert = require('assert');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('Playwright fehlt: übersprungen'); process.exit(0); }
const { fakeOrdner } = require('./hilfe-mappe-ordner.js'), M = require('../src/pzt/mappe.js');
const LPU = require('./daten/lp-uebergabe-beispiel.json'), PZTG = require('./daten/pzt-uebergabe-beispiel-geraete.json');
const URL = 'file://' + path.join(__dirname, '..', 'dist', 'kalkulationstool.html'), BILD = process.env.KALK_BILDER;
const frei = (U, zeit, von) => JSON.stringify(M.mitFreigabe(U, { zeit: new Date(zeit), von, werkzeug: 'Test' }));
const BAUM = { freigaben: { 'lp-uebergabe-2026-12-11-100000-kt.json': frei(LPU, '2026-12-11T09:00:00Z', 'kt'), 'pzt-uebergabe-2026-12-12-100000-ml.json': frei(PZTG, '2026-12-12T09:00:00Z', 'ml') } };
let n = 0; const ok = (c, t) => { assert.ok(c, t); n++; };

(async () => {
  const browser = await chromium.launch(), fehler = [], pg = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, deviceScaleFactor: BILD ? 2 : 1 })).newPage();
  pg.on('console', (m) => { if (m.type() === 'error') fehler.push(m.text()); }); pg.on('pageerror', (e) => fehler.push(e.message));
  await pg.addInitScript('window.KALK_TEST = {}; window.fakeOrdner = ' + fakeOrdner.toString() + ';');
  await pg.addInitScript((baum) => { window.ORDNER = window.fakeOrdner('Projekt Muster', baum); window.showDirectoryPicker = async () => window.ORDNER; }, BAUM);
  await pg.goto(URL); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('kalk-stufe', 'voll'); }); await pg.reload(); await pg.waitForTimeout(150);
  const geh = async (v) => { await pg.evaluate((v) => { location.hash = '#/' + v; window.dispatchEvent(new PopStateEvent('popstate')); }, v); await pg.waitForTimeout(100); };
  const P = () => pg.evaluate(() => JSON.parse(JSON.stringify(window.KALK_TEST.S.P))), offen = () => pg.evaluate(() => document.querySelector('#dlg').open), dlg = () => pg.textContent('#dlg'), warte = () => pg.waitForTimeout(250);
  const bild = async (sel, name) => { if (BILD) await (await pg.$(sel)).screenshot({ path: path.join(BILD, name) }); };
  await pg.click('#main [data-act="beispiel"]'); await pg.waitForTimeout(150); await geh('uebernahme');
  await pg.click('#mappe-karte [data-act="mappe-waehlen"]'); await pg.waitForFunction(() => { const m = window.KALK_TEST.mappe(); return m && m.eintraege.length === 2; }); await warte();

  // Folge: der erste Stand übersprungen, der zweite kommt trotzdem
  const alles = async () => { await pg.click('#main [data-act="mappe-alles"]'); await warte(); };
  await alles(); const erster = await dlg(); ok(await offen() && await pg.$('#dlg button[value="skip"]') && /Folge abbrechen/.test(erster), 'Folge: Überspringen und Folge abbrechen');
  await pg.click('#dlg button[value="skip"]'); await warte(); ok(await offen() && await dlg() !== erster, 'Überspringen: nächster Stand');
  await pg.click('#dlg button[value="abbrechen"]'); await warte(); ok(!(await offen()) && /0 von 2 Ständen erledigt\. Noch offen: .+, .+/.test(await pg.textContent('#toast')), 'Meldung nennt die offenen Stände');
  await alles(); await pg.click('#dlg button[value="abbrechen"]'); await warte(); ok(!(await offen()) && /Noch offen: .+, .+/.test(await pg.textContent('#toast')), 'Folge abbrechen: auch der folgende Stand wird genannt');

  // Auswahl: Regalanlage stellt der Kunde, Bodenmarkierung mit eigenem Grund
  const nimm = async () => { await pg.click('#mappe-tab tr[data-mappe="lp-uebergabe"] [data-act="mappe-nimm"]'); await warte(); };
  await nimm(); ok(!(await pg.$('#dlg button[value="skip"]')) && /\d+ werden übernommen/.test(await dlg()), 'einzeln: kein Überspringen, alle Positionen gewählt');
  await pg.click('#dlg details.ue-aus summary'); await pg.selectOption('#dlg [data-ue-aus="regalanlage"]', 'vom Kunden gestellt'); await warte();
  await pg.selectOption('#dlg [data-ue-aus="bom-marking"]', 'anderer Grund'); await warte(); await pg.fill('#dlg [data-ue-ausgrund="bom-marking"]', 'macht der Vermieter'); await pg.press('#dlg [data-ue-ausgrund="bom-marking"]', 'Tab'); await warte();
  ok(/2 von \d+ nicht übernommen/.test(await dlg()) && await pg.$eval('#dlg [data-ue-ausgrund="bom-marking"]', (e) => e.value) === 'macht der Vermieter', 'Auswahl mit Grund'); await bild('#dlg', 'auswahl-dialog.png');
  await pg.click('#dlg button[value="ok"]'); await warte(); let p = await P();
  ok(!p.capex.some((c) => c.lp) && p.positionen.some((x) => x.lp) && p.quellen.lagerplaner.ausgelassen.map((x) => x.grund).join() === 'vom Kunden gestellt,macht der Vermieter', 'nicht angelegt, Gründe vermerkt');
  ok(/2 Positionen/.test(await pg.textContent('#ue-aus-chip')) && /Regalanlage \(vom Kunden gestellt\)/.test(await pg.getAttribute('#ue-aus-chip', 'data-tip')), 'Übernahme zeigt die ausgelassenen Positionen');
  // gemerkt, dann zurückgenommen
  await pg.setInputFiles('#file-ue', { name: 'lp.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(LPU)) }); await warte();
  ok(await pg.$eval('#dlg [data-ue-aus="regalanlage"]', (e) => e.value) === 'vom Kunden gestellt', 'nächste Übernahme: Auswahl gemerkt'); await pg.selectOption('#dlg [data-ue-aus="regalanlage"]', ''); await warte();
  await pg.click('#dlg button[value="ok"]'); await warte(); p = await P(); const reg = p.capex.find((c) => c.lp === 'regalanlage'); ok(reg && reg.menge === 1 && Math.abs(reg.preis - 76062.24) < 0.01, 'Regalanlage als ein Anlagegut');
  await geh('capex'); await pg.click('#main tr.wahl[data-id="lp-regalanlage"]'); await warte(); ok(/Rahmen/.test(await pg.evaluate(() => document.querySelector('#main .detail').innerHTML)), 'Teile im Detail');

  // Ganzen Stand nicht übernehmen: ohne Grund kein Vermerk, mit Grund nicht mehr neu
  await geh('uebernahme'); const pz = async () => { await pg.click('#mappe-tab tr[data-mappe="pzt-uebergabe"] [data-act="mappe-nimm"]'); await warte(); await pg.click('#dlg button[value="verzicht"]'); await warte(); };
  await pz(); await pg.click('#dlg button:has-text("Vermerken")'); await warte(); ok(!(await P()).quellen.verzicht, 'ohne Grund kein Vermerk');
  await pz(); await pg.fill('#vz-grund', 'Angebot rechnet mit der alten Fassung'); await pg.click('#dlg button:has-text("Vermerken")'); await warte(); p = await P();
  ok(p.quellen.verzicht.length === 1 && p.quellen.verzicht[0].quelle === 'prozesszeitentool' && /bewusst nicht übernommen/.test(await pg.textContent('#mappe-tab tr[data-mappe="pzt-uebergabe"]')), 'Stand mit Grund vermerkt, nicht mehr neu');

  // Regiesätze in der Angebotsunterlage
  await pg.evaluate(() => { window.KALK_TEST.S.P = null; }); await geh('start'); await pg.reload(); await warte(); await pg.click('#main [data-act="beispiel"]'); await warte(); await geh('angebot');
  ok(!(await pg.$('#rs-tabelle')) && await pg.$('#ang-regie'), 'Regiesätze nur auf Wunsch'); await pg.selectOption('#ang-regie', 'lz'); await warte();
  let zeilen = await pg.$$eval('#rs-tabelle tbody tr', (T) => T.map((t) => t.innerText)); ok(zeilen.length >= 4 && zeilen.length % 2 === 0 && /\d,\d\d €/.test(zeilen[0]), 'je Rolle normal und Überstunde');
  ok((await pg.$('#rs-fehlt') !== null) === zeilen.some((t) => /fehlt/.test(t)), 'fehlende Zuschlagssätze mit Weg dorthin');
  await pg.evaluate(() => { window.KALK_TEST.S.P.zuschlagswerk = { name: 'Beispiel', land: 'DE', saetze: { nacht: 0.25, samstag: 0.25, sonntag: 0.5, feiertag: 1 } }; }); await pg.selectOption('#ang-regie', '2029'); await warte();
  ok(!(await pg.$('#rs-fehlt')) && /Regiesätze je Stunde 2029/.test(await pg.textContent('.angebot')), 'mit Zuschlagswerk vollständig, je Jahr wählbar'); await bild('#rs-tabelle', 'regiesaetze-angebot.png'); await pg.selectOption('#ang-regie', 'lz'); await warte();
  zeilen = await pg.$$eval('#rs-tabelle tbody tr', (T) => T.map((t) => t.innerText));
  const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#main [data-act="csv-angebot"]')]); const csv = fs.readFileSync(await dl.path(), 'utf8'); ok(/Regiesätze je Stunde/.test(csv) && /Überstunde/.test(csv), 'CSV enthält die Regiesätze');
  await pg.fill('[data-p="abruf.ueberstunden"]', '50'); await pg.press('[data-p="abruf.ueberstunden"]', 'Tab'); await warte(); ok((await P()).abruf.ueberstunden === 0.5 && (await pg.$$eval('#rs-tabelle tbody tr', (T) => T.map((t) => t.innerText)))[1] !== zeilen[1], 'Überstundenzuschlag ohne Prozentzeichen');
  assert.deepStrictEqual(fehler, [], 'keine Fehler im Browser'); await browser.close();
  console.log('Auswahl bei der Übernahme und Regiesätze (Oberfläche): ' + n + ' Prüfungen bestanden');
})().catch((e) => { console.error(e); process.exit(1); });
