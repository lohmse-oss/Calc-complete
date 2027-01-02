/* Oberflächentest: dist/kalkulationstool.html im Browser (Playwright, Chromium).
 *   npm run build && npm run test:ui
 * Prüft: keine Fehler in der Konsole, alle Ansichten zeichnen, Kennzahlen = Rechenkern, Ändern und Rückgängig,
 * Prüfungen reagieren, Speichern und Öffnen ergeben dieselbe Projektakte, Entwurf überlebt das Neuladen, CSV-Export,
 * Übernahme aus Lagerplaner und Prozesszeitentool mit Dialog, Abgleich, Übersteuerung und Konflikt (Stufe 3). */
const path = require('path'), fs = require('fs'), assert = require('assert');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('Playwright fehlt: Oberflächentest übersprungen (npm i -D playwright)'); process.exit(0); }
const K = require('../src/kalk-kern.js'), S = require('../src/schema.js'), UE = require('../src/uebernahme.js'), { beispiel, baue } = require('../build.js');
const LPU = require('./daten/lp-uebergabe-beispiel.json'), PZTU = require('./daten/pzt-uebergabe-beispiel.json');
const PZTG = require('./daten/pzt-uebergabe-beispiel-geraete.json');
const PZTP = require('./daten/pzt-uebergabe-beispiel-pause.json');
const json = (name, x) => ({ name: name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(x)) });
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
  await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('kalk-stufe', 'voll'); });   // alle Funktionen; Light prüft der E2E-Test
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
  ok(Math.abs(R.laufzeitumsatz.angebot - 3698055) < 1, 'Referenzfall A: Laufzeitumsatz 3.698.055 € (Zuschläge in der Abwesenheit, steuerfreie Zuschläge beitragsfrei)');
  ok((await pg.textContent('#status')).includes('3,70 Mio. €'), 'Kennzahl Angebot angezeigt');
  ok(!s.dirty, 'Beispiel unverändert');

  // Alle Ansichten zeichnen ohne Fehler
  const views = ['start', 'projekt', 'kalender', 'schicht', 'preise', 'personal', 'overhead', 'sachkosten', 'capex', 'opex', 'miete', 'fremd', 'sopro', 'impl', 'zuschlaege', 'verteilung', 'preisblatt', 'risiko', 'varianten', 'pruefung', 'summary', 'staende', 'angebot', 'ueber', 'uebernahme'];
  for (const v of views) {
    await geh(v);
    const t = await pg.textContent('#main');
    ok(!t.includes('konnte nicht gezeichnet werden') && t.length > 100, 'Ansicht ' + v + ' zeichnet');
    ok(!/NaN/.test(t), 'Ansicht ' + v + ' ohne „NaN“');
    if (v === 'start') ok(/\(Schritt 2\)/.test(t) && /\(Schritte 5–7\)/.test(t), 'Startseite verweist mit den richtigen Nummern auf die Schritte');
    for (const sel of ['tr.wahl']) { const z = await pg.$('#main ' + sel); if (z) { await z.click(); await pg.waitForTimeout(60); ok(!(await pg.textContent('#main')).includes('konnte nicht gezeichnet werden'), 'Detail in ' + v + ' zeichnet'); } }
  }
  await geh('preisblatt');
  const pb = await pg.textContent('#main');
  ok(pb.includes('16,41 €') && pb.includes('1,6331 €') && pb.includes('16.029,23 €') && pb.includes('269.461,08 €'), 'Preisblatt zeigt die Preise des Referenzfalls');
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
  ok((await pg.textContent('#fs-amp')).includes('Fehler'), 'Qualitätsstatus Fehler');
  await tippe('[data-p="' + vtPfad + '"]', vtAlt);
  ok(!(await st()).pruef.some((t) => /^rot /.test(t)), 'Zurückgesetzt: keine roten Prüfungen');

  // Speichern → Datei → Öffnen ergibt dieselbe Projektakte
  const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#btn-save')]);
  ok(/Referenzfall-A.*_Kalkulation_Projekt_\d{4}-\d\d-\d\d-\d{4}\.calc\.json$/.test(dl.suggestedFilename()), 'Dateiname aus der Projektbezeichnung');
  const datei = fs.readFileSync(await dl.path(), 'utf8'), L = S.lies(datei);
  ok(L.projekt && !L.fehler.length, 'Gespeicherte Datei ist eine gültige Projektakte');
  const imBrowser = await pg.evaluate(() => JSON.stringify(window.KALK_TEST.S.P));
  assert.deepStrictEqual(L.projekt, JSON.parse(imBrowser)); n++;
  ok(!(await st()).dirty, 'Nach dem Speichern nicht mehr „ungespeichert“');
  ok(L.projekt.saetze.capex.begruendung === 'Höheres Risiko bei Sonderfahrzeugen', 'Begründung in der Datei');

  // Neu, dann die Datei öffnen
  await pg.click('#dd-datei summary'); await pg.click('#dd-datei [data-act="neu"]'); await pg.waitForTimeout(120);
  await pg.click('#dlg button[value="1"]'); await pg.waitForTimeout(120);   // Schnellstart: leer anlegen
  s = await st();
  ok(s.view === 'start' && s.angebot === 0, 'Neue Kalkulation: leer, Arbeitsliste');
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

  // ───── Übernahme aus dem Lagerplaner (Stufe 3) ─────
  const P0 = await pg.evaluate(() => JSON.stringify(window.KALK_TEST.S.P));
  await geh('uebernahme');
  ok((await pg.textContent('#main')).includes('Noch nichts übernommen'), 'Übernahme: noch nichts verknüpft');
  const u0 = (await st()).undo;
  await pg.setInputFiles('#file-ue', json('lager-lp-uebergabe.json', LPU)); await pg.waitForTimeout(150);
  let dlg = await pg.textContent('#dlg');
  ok(await pg.evaluate(() => document.querySelector('#dlg').open && document.querySelector('#dlg').classList.contains('breit')), 'Übergabe öffnet den Dialog');
  ok(dlg.includes('Übernahme aus dem Lagerplaner') && dlg.includes('Preisstand 2026-11'), 'Dialog nennt Quelle und Preisstand');
  ok(await pg.$eval('#dlg [data-ue-z="halle"]', (e) => e.value) === 'mi-halle', 'Halle: Vorschlag nach Namen ist die bestehende Halle');
  ok(dlg.includes('Halle (Flächen & Miete) verknüpft mit dem Lagerplaner') && dlg.includes('Halle · Menge: 1 → 4.320'), 'Änderungsliste nennt Verknüpfung und neue Menge');
  ok(/Leasingrate je Fahrzeug und Monat fehlt \(den Preis pflegt die Kalkulation\): [^:]*Schubmaststapler/.test(dlg), 'Hinweise des Abgleichs im Dialog, gleiche zu mehreren Einträgen in einer Zeile');
  await pg.selectOption('#dlg [data-ue-z="halle"]', ''); await pg.waitForTimeout(60);
  ok((await pg.textContent('#dlg')).includes('Halle (Flächen & Miete): 4.320 × 5,50 €'), 'Ohne Zuordnung: Halle als neue Position');
  await pg.selectOption('#dlg [data-ue-z="halle"]', 'mi-halle'); await pg.waitForTimeout(60);
  await pg.click('#dlg button[value="ok"]'); await pg.waitForTimeout(150);
  s = await st();
  const soll = UE.uebernimmLager(JSON.parse(P0), LPU, { zuordnung: { halle: 'mi-halle' }, datei: 'lager-lp-uebergabe.json', zeit: 'x' }).projekt;
  const ist = await pg.evaluate(() => JSON.parse(JSON.stringify(window.KALK_TEST.S.P)));
  ok(/^\d{4}-\d\d-\d\dT/.test(ist.quellen.lagerplaner.uebernommen), 'Zeitpunkt der Übernahme vermerkt');
  ist.quellen.lagerplaner.uebernommen = soll.quellen.lagerplaner.uebernommen;
  assert.deepStrictEqual(ist, soll); n++;
  ok(s.view === 'uebernahme' && s.undo === u0 + 1 && s.dirty, 'Übernommen wie der Kern, als eine rückgängig machbare Änderung');
  ok(s.pruef.some((t) => t === 'gelb opex Position Schubmaststapler: Preis je Monat fehlt (aus dem Lagerplaner ohne Preis)'), 'Fehlende Leasingrate ist gelb bei Betrieb & Leasing');
  ok(s.pruef.some((t) => /^info uebernahme Übernahme aus dem Lagerplaner vom .*lager-lp-uebergabe\.json.*Preisstand 2026-11/.test(t)), 'Stand der Übernahme in den Prüfungen');
  ok(s.pruef.some((t) => /^rot verteilung /.test(t)), 'Neue Kosten ohne Verteilung sind rot');
  const tUe = await pg.textContent('#main');
  ok(tUe.includes('Verknüpfte Einträge') && (await pg.$$('#main .chip.lp')).length === soll.capex.concat(soll.positionen).filter((x) => x.lp).length, 'Ansicht listet alle verknüpften Einträge mit Herkunft');
  await pg.keyboard.press('Control+z'); await pg.waitForTimeout(100);
  ok(await pg.evaluate(() => JSON.stringify(window.KALK_TEST.S.P)) === P0, 'Rückgängig nimmt die ganze Übernahme zurück');
  await pg.keyboard.press('Control+y'); await pg.waitForTimeout(100);

  // Übersteuern im Detail: Chip, gelb ohne Begründung, Begründung im Abgleich
  const iFrame = await pg.evaluate(() => window.KALK_TEST.S.P.capex.findIndex((c) => c.id === 'lp-bom-marking'));
  await geh('capex'); await pg.click('#main tr.wahl[data-id="lp-bom-marking"]'); await pg.waitForTimeout(80);
  ok((await pg.textContent('#main .detail')).includes('Abgleich mit dem Lagerplaner'), 'Detail zeigt den Abgleich');
  await tippe('[data-p="capex.' + iFrame + '.preis"]', '50');
  s = await st();
  ok(s.pruef.some((t) => /^gelb capex Übersteuert ohne Begründung: .*Stückpreis 50,00 € statt 4,00 € aus dem Lagerplaner/.test(t)), 'Übersteuert ohne Begründung ist gelb');
  ok((await pg.textContent('#main tr.wahl[data-id="lp-bom-marking"]')).includes('übersteuert'), 'Chip „übersteuert“ in der Liste');
  await tippe('[data-p="capex.' + iFrame + '.uebersteuert.preis"]', 'Rahmenvertrag 2027');
  ok(!(await st()).pruef.some((t) => /Übersteuert ohne Begründung/.test(t)), 'Mit Begründung nicht mehr gelb');

  // Neue Lieferung mit anderem Preis: Konflikt, der übersteuerte Wert bleibt
  const LP2 = JSON.parse(JSON.stringify(LPU)); LP2.investitionen.find((x) => x.id === 'bom-marking').preis = 52;
  await pg.setInputFiles('#file-ue', json('lager-2.json', LP2)); await pg.waitForTimeout(150);
  dlg = await pg.textContent('#dlg');
  ok((await pg.$$('#dlg [data-ue-k]')).length === 1 && dlg.includes('Rahmenvertrag 2027') && dlg.includes('52,00 €'), 'Konflikt mit Begründung und neuem Wert');
  ok(!(await pg.$('#dlg [data-ue-z]')), 'Bereits verknüpft: keine Zuordnung mehr nötig');
  await pg.click('#dlg button[value="ok"]'); await pg.waitForTimeout(150);
  let fr = await pg.evaluate((i) => window.KALK_TEST.S.P.capex[i], iFrame);
  ok(fr.preis === 50 && fr.abgleich.werte.preis === 52 && fr.uebersteuert.preis === 'Rahmenvertrag 2027', 'Ohne Haken bleibt der Wert der Kalkulation');
  await geh('uebernahme');
  ok((await pg.textContent('#main')).includes('Übersteuerungen'), 'Übersicht der Übersteuerungen');
  await pg.click('#main [data-act="ue-zurueck"]'); await pg.waitForTimeout(100);
  fr = await pg.evaluate((i) => window.KALK_TEST.S.P.capex[i], iFrame);
  ok(fr.preis === 52 && !fr.uebersteuert && !(await pg.textContent('#main')).includes('Übersteuerungen'), '„Wert des Werkzeugs“ nimmt die Lieferung');

  // Schwebender Abgleich (Pilot): Herkunftsmarke öffnet den Abgleich an der Zeile; Enter übernimmt, Esc nimmt zurück, Klick daneben schließt
  const uA = (await st()).undo, KN = '#main [data-act="ue-pop"][data-k="capex:lp-bom-marking"]';
  await geh('capex'); await tippe('[data-p="capex.' + iFrame + '.preis"]', '50');
  await pg.click(KN); await pg.waitForTimeout(80);
  const pop = await pg.evaluate((kn) => {
    const p = document.querySelector('#ue-pop'), b = document.querySelector(kn); if (!p) return null;
    const r = p.getBoundingClientRect(), rb = b.getBoundingClientRect();
    return { an: b.getAttribute('aria-expanded'), fokus: document.activeElement.getAttribute('data-p'), innen: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight,
      nah: Math.abs(r.top - rb.bottom) < 8 || Math.abs(rb.top - r.bottom) < 8, text: p.textContent };
  }, KN);
  ok(pop && pop.an === 'true' && pop.innen && pop.nah && /Stückpreis50,00 €52,00 €/.test(pop.text), 'Marke öffnet den Abgleich an der Zeile: 50,00 € statt 52,00 €');
  ok(pop.fokus === 'capex.' + iFrame + '.uebersteuert.preis', 'Fokus im Feld Begründung');
  await pg.keyboard.type('Pilot'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(120);
  fr = await pg.evaluate((i) => window.KALK_TEST.S.P.capex[i], iFrame);
  ok(fr.uebersteuert.preis === 'Pilot' && !(await pg.$('#ue-pop')) && await pg.evaluate((kn) => document.activeElement === document.querySelector(kn), KN), 'Enter übernimmt die Begründung, schließt, Fokus zurück an der Marke');
  await pg.keyboard.press('Enter'); await pg.waitForTimeout(80);
  ok(!!(await pg.$('#ue-pop')), 'Enter auf der Marke öffnet');
  await pg.click('#ue-pop [data-act="ue-zurueck"]'); await pg.waitForTimeout(100);
  fr = await pg.evaluate((i) => window.KALK_TEST.S.P.capex[i], iFrame);
  ok(fr.preis === 52 && !fr.uebersteuert && (await pg.textContent('#ue-pop')).includes('wie geliefert'), '„Wert des Werkzeugs“ im schwebenden Abgleich, er bleibt offen');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(120);
  fr = await pg.evaluate((i) => window.KALK_TEST.S.P.capex[i], iFrame);
  ok(fr.preis === 50 && fr.uebersteuert.preis === 'Pilot' && !(await pg.$('#ue-pop')) && (await st()).undo === uA + 2, 'Esc nimmt alles seit dem Öffnen zurück und schließt');
  await pg.click(KN); await pg.waitForTimeout(80);
  await pg.click('#main .card h3 >> nth=0'); await pg.waitForTimeout(80);
  ok(!(await pg.$('#ue-pop')), 'Klick daneben schließt');
  ok((await pg.$$('#main [data-act="ue-pop"]')).length === (await pg.evaluate(() => window.KALK_TEST.S.P.capex.filter((c) => c.lp && c.abgleich && c.abgleich.werte).length)), 'Marke als Knopf nur an verknüpften Einträgen');
  await pg.evaluate(() => document.activeElement.blur()); await pg.keyboard.press('Control+z'); await pg.keyboard.press('Control+z'); await pg.waitForTimeout(120);
  fr = await pg.evaluate((i) => window.KALK_TEST.S.P.capex[i], iFrame);
  ok(fr.preis === 52 && !fr.uebersteuert && (await st()).undo === uA, 'Stand wie vor dem Pilotteil');

  // Gleiche Lieferung noch einmal: keine Änderung, Abbrechen ändert nichts
  const u1 = (await st()).undo;
  await pg.setInputFiles('#file-ue', json('lager-2.json', LP2)); await pg.waitForTimeout(150);
  ok((await pg.textContent('#dlg')).includes('Keine Änderung') && (await pg.textContent('#dlg button[value="ok"]')) === 'Stand vermerken', 'Gleiche Übergabe: keine Änderung');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(80);
  ok((await st()).undo === u1, 'Abbrechen ändert nichts');

  // Prozesszeitentool über „Öffnen“: erkannt, Lohngruppen neuer Funktionen im Dialog
  const PZ = await pg.evaluate(() => JSON.stringify(window.KALK_TEST.S.P));
  await pg.setInputFiles('#file-open', json('pzt-uebergabe.json', PZTU)); await pg.waitForTimeout(150);
  dlg = await pg.textContent('#dlg');
  ok(dlg.includes('Übernahme aus dem Prozesszeitentool') && /Lohngruppe fehlt/.test(dlg), 'Übergabe des Prozesszeitentools über Öffnen erkannt, ersetzt die Kalkulation nicht');
  const lgSel = await pg.$$('#dlg [data-ue-lg]');
  ok(await pg.$eval('#dlg [data-ue-z="f1|MO-FR 2"]', (e) => e.value) === 'p-stapler' && lgSel.length === 2, 'Staplerfahrer zur Funktion Stapler vorgeschlagen; Lohngruppe je neuer Funktion wählbar');
  for (let k = 0; k < lgSel.length; k++) { await pg.fill('#dlg [data-ue-lg] >> nth=' + k, '6'); await pg.press('#dlg [data-ue-lg] >> nth=' + k, 'Tab'); await pg.waitForTimeout(60); }
  ok(!/Lohngruppe fehlt/.test(await pg.textContent('#dlg')), 'Mit Lohngruppen kein Hinweis mehr');
  await pg.click('#dlg button[value="abbrechen"]'); await pg.waitForTimeout(80);
  ok(await pg.evaluate(() => JSON.stringify(window.KALK_TEST.S.P)) === PZ, 'Abbrechen: Kalkulation unverändert');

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

  // Sammelaktion in der Verteilung: Referenzfall A öffnen, Lagerplaner dazu, die neuen Positionen auf einmal verteilen
  await pg.setInputFiles('#file-open', { name: 'referenzfall-a.calc.json', mimeType: 'application/json', buffer: Buffer.from(datei) }); await pg.waitForTimeout(150);
  if (await pg.evaluate(() => document.querySelector('#dlg').open)) { await pg.click('#dlg button.prim'); await pg.waitForTimeout(150); }
  await pg.setInputFiles('#file-ue', json('lager-sammel.json', LPU)); await pg.waitForTimeout(150);
  await pg.click('#dlg button[value="ok"]'); await pg.waitForTimeout(150);
  await geh('verteilung');
  const nOffen = +(await pg.$eval('#vt-s-bereich option[value="alle"]', (e) => e.textContent)).replace(/\D/g, '');
  ok(nOffen > 3 && (await pg.textContent('#main')).includes('stecken in keinem Preis'), 'Nach der Übernahme: Leiste „Offene verteilen“ mit ' + nOffen + ' Positionen');
  await pg.selectOption('#vt-s-art', 'schluessel:kosten'); await pg.click('#main [data-act="vt-sammel"]'); await pg.waitForTimeout(150);
  s = await st();
  const Rs = await pg.evaluate(() => window.KALK_TEST.S.R);
  ok(!Rs.ueberleitung.zeilen.some((z) => z.art === 'nicht-verteilt') && (await pg.textContent('#main')).includes('Alle Kosten stecken in Preisen') && !(await pg.$('#main .vt-sammel')), 'Sammelaktion: alles verteilt, Leiste weg');
  ok(Object.values(Rs.verteilungSchluessel).length === nOffen && Object.values(Rs.verteilungSchluessel).every((v) => v.schluessel === 'kosten' && Math.abs(v.summe - 1) < 1e-9), 'Jede Position mit Schlüssel Einzelkosten, Anteile 100 %');
  ok((await pg.$$('#main .chip.sl')).length === nOffen && (await pg.$$('#main [data-act="vt-loesen"]')).length === nOffen, 'Geschlüsselte Zeilen mit Chip und „lösen“');
  const lid = Object.keys(Rs.verteilungSchluessel)[0];
  await pg.click('#main [data-act="vt-loesen"][data-id="' + lid + '"]'); await pg.waitForTimeout(120);
  ok(await pg.evaluate((id) => Math.abs(Object.values(window.KALK_TEST.S.P.verteilung[id].anteile).reduce((x, y) => x + y, 0) - 1) < 1e-9, lid), 'gelöste Anteile ergeben genau 100 %');
  ok(await pg.evaluate((id) => { const v = window.KALK_TEST.S.P.verteilung[id]; return !v.schluessel && Math.abs(Object.values(v.anteile).reduce((a, b) => a + b, 0) - 1) < 1e-5; }, lid), '„lösen“ macht feste Anteile');
  await pg.keyboard.press('Control+z'); await pg.waitForTimeout(120);
  ok(await pg.evaluate((id) => window.KALK_TEST.S.P.verteilung[id].schluessel === 'kosten', lid), 'Strg+Z nimmt „lösen“ zurück');

  // Tarif je Jahr aus der Projektakte: angezeigt, und die Zelle des Startjahres lässt die späteren Tarife stehen
  const DTJ = JSON.parse(datei), PTJ = JSON.parse(JSON.stringify(L.projekt)), t0 = PTJ.lohn.tarif['6'][2028];
  PTJ.lohn.tarif['6'] = { 2028: t0, 2029: 22.5 };
  (DTJ.projekt ? DTJ.projekt : DTJ).lohn.tarif['6'] = PTJ.lohn.tarif['6'];
  await pg.setInputFiles('#file-open', { name: 'tarif-je-jahr.calc.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(DTJ)) }); await pg.waitForTimeout(150);
  if (await pg.evaluate(() => document.querySelector('#dlg').open)) { await pg.click('#dlg button.prim'); await pg.waitForTimeout(150); }
  await geh('kalender');
  ok((await pg.textContent('#main')).includes('2029: 22,50 €'), 'Tarif eines späteren Jahres steht unter dem Startwert');
  await tippe('#main input[aria-label="Tarif LG 6"]', '20');
  const tj = await pg.evaluate(() => window.KALK_TEST.S.P.lohn.tarif['6']), lagerG = await pg.evaluate(() => window.KALK_TEST.S.R.personal[0].jahre[2029].grundlohn);
  ok(tj[2028] === 20 && tj[2029] === 22.5, 'Startjahr geändert, Tarif 2029 bleibt');
  ok(Math.abs(lagerG - (22.5 + PTJ.personal[0].zulage * (1 + PTJ.lohn.steigerungStandard))) < 1e-9, 'Grundlohn 2029 aus dem Tarif des Jahres');

  // Nachkommastellen: automatisch vier Stellen unter 10 €, im Projekt auf zwei übersteuerbar
  const pb2 = () => pg.evaluate(() => window.KALK_TEST.S.R.kostentraeger.find((p) => p.id === 'pb2'));
  ok((await pb2()).stellen === 4, 'Kommission automatisch mit vier Stellen');
  await geh('projekt'); await tippe('#f-nachkommastellen', '2');
  const zwei = await pb2();
  ok(zwei.stellen === 2 && zwei.preis === Math.round(zwei.preisKalkuliert * 100) / 100 && await pg.evaluate(() => window.KALK_TEST.S.P.nachkommastellen === 2), 'Projekt auf zwei Stellen gerundet');
  await geh('preisblatt'); ok((await pg.textContent('#main')).includes(zwei.preis.toFixed(2).replace('.', ',') + ' €'), 'Preisblatt zeigt zwei Stellen');
  await pg.keyboard.press('Control+z'); await pg.waitForTimeout(120);
  ok((await pb2()).stellen === 4, 'Strg+Z: wieder automatisch');

  // Lohnkette (Nr. 23): Unfallversicherung, Basis der Abwesenheit, steuerfreier Satz je Zone; Lohnkette zeigt den beitragsfreien Teil
  const lager = () => pg.evaluate(() => window.KALK_TEST.S.R.personal[0].jahre[window.KALK_TEST.S.R.jahre[0]]);
  const L0 = await lager();
  ok(L0.svErsparnis > 0.3 && L0.steuerfrei > 0.08, 'Lager: steuerfreier Zuschlag beitragsfrei (' + L0.svErsparnis.toFixed(2) + ' €/h)');
  await geh('kalender'); await tippe('#f-lohn-uvAG', '1,5');
  const L1 = await lager();
  ok(await pg.evaluate(() => window.KALK_TEST.S.P.lohn.uvAG === 0.015) && L1.svErsparnis < L0.svErsparnis, 'Unfallversicherung 1,5 %: weniger beitragsfrei');
  await pg.selectOption('#f-lohn-abwesenheitBasis', 'grundlohn'); await pg.waitForTimeout(150);
  ok((await lager()).sozialloehne < L1.sozialloehne && await pg.evaluate(() => window.KALK_TEST.S.P.lohn.abwesenheitBasis === 'grundlohn'), 'Abwesenheit nur auf den Grundlohn (wie V6.1)');
  await pg.keyboard.press('Control+z'); await pg.waitForTimeout(120); await pg.keyboard.press('Control+z'); await pg.waitForTimeout(120);
  ok(Math.abs((await lager()).agLohnStunde - L0.agLohnStunde) < 1e-9, 'Strg+Z: Lohnkette wie vorher');
  await geh('schicht');
  ok((await pg.textContent('#main')).includes('steuerfrei') && await pg.$('[aria-label="steuerfreier Satz Zone C3"]') !== null, 'Zonen mit steuerfreiem Satz');
  await tippe('[aria-label="steuerfreier Satz Zone C3"]', '30');
  ok(await pg.evaluate(() => window.KALK_TEST.S.P.schichtzonen.steuerfrei.C3 === 0.3) && (await lager()).steuerfrei < L0.steuerfrei, 'Zone C3 übersteuert: weniger steuerfrei');
  await pg.keyboard.press('Control+z'); await pg.waitForTimeout(120);
  await geh('personal'); await pg.click('#main tbody tr'); await pg.waitForTimeout(120);
  ok((await pg.textContent('#main')).includes('SV-frei (§ 3b)') && (await pg.textContent('#main')).includes('(Grundlohn + Schichtzuschlag + Prämien)'), 'Lohnkette mit beitragsfreiem Teil und Rechenweg');

  // Abrufstunden zu Vollkosten (Nr. 24) und EBITA vor kalkulatorischen Zinsen (Nr. 25)
  await geh('zuschlaege');
  const zt = await pg.textContent('#main');
  ok(zt.includes('Abrufstunden') && zt.includes('ohne kalkulatorische Zinsen'), 'Zuschläge: Abrufstunden und EBITA-Definition');
  const gk = await pg.evaluate(() => window.KALK_TEST.S.R.ueberleitung.abrufGemeinkosten.kalkuliert);
  ok(gk > 0.18 && gk < 0.24 && (await pg.getAttribute('#f-abruf-gemeinkosten', 'placeholder')).includes('(kalkuliert)'), 'Gemeinkostenzuschlag kalkuliert ' + (gk * 100).toFixed(1) + ' % als Platzhalter');
  await pg.evaluate(() => window.KALK_TEST.aendere((P) => { P.preise.push({ id: 'ab-ui', name: 'Regiestunde', art: 'stunde', status: 'abruf', funktion: P.personal[0].id }); }, 'Abruf'));
  await pg.waitForTimeout(120); await geh('zuschlaege'); await tippe('#f-abruf-gemeinkosten', '0');
  let up = await st();
  ok(up.pruef.some((t) => /^rot zuschlaege Abrufstunden mit Gemeinkostenzuschlag 0,0 %/.test(t)) && await pg.$('#f-abruf-begruendung.fehlt') !== null, 'Teilkosten ohne Begründung: rot, Feld markiert');
  await tippe('#f-abruf-begruendung', 'Leitung trägt Zusatzstunden');
  up = await st();
  ok(up.pruef.some((t) => /^gelb zuschlaege Abrufstunden mit Gemeinkostenzuschlag/.test(t)), 'mit Begründung gelb');
  const ebi = await pg.evaluate(() => { const U = window.KALK_TEST.S.R.ueberleitung; return { e: U.ebita, z: U.zinsen, k: U.selbstkosten }; });
  await geh('pruefung');
  ok((await pg.textContent('#main')).includes('ohne kalkulatorische Zinsen') && ebi.z > 7000, 'Prüfungen: EBITA vor kalkulatorischen Zinsen (' + Math.round(ebi.z) + ' €)');
  for (let i = 0; i < 3; i++) { await pg.keyboard.press('Control+z'); await pg.waitForTimeout(120); }
  ok(await pg.evaluate(() => !window.KALK_TEST.S.P.abruf && !window.KALK_TEST.S.P.preise.some((p) => p.id === 'ab-ui')), 'Strg+Z: Abruf zurückgenommen');

  // Zuschläge individualisierbar (Nr. 26): Schnellwahl je Kostenblock, Handling, Sätze je Jahr, Sätze je Kostenposition
  await geh('zuschlaege');
  const sP = () => pg.evaluate(() => JSON.parse(JSON.stringify(window.KALK_TEST.S.P)));
  const uZ = (await st()).undo, aZ = (await st()).angebot;
  ok((await pg.$$('#main select[data-satzart]')).length === K.BLOECKE.length, 'Schnellwahl je Kostenblock');
  await pg.selectOption('select[data-satzart="saetze.fremd"]', 'ohneMarge'); await pg.waitForTimeout(150);
  let zP = await sP(), zs = await st();
  ok(JSON.stringify(zP.saetze.fremd) === '{"gewinn":0,"risiko":0,"verhandlung":0}', 'ohne Marge: Gewinn, Risiko, Verhandlung 0, Umlagen bleiben');
  ok(Math.abs(zs.angebot - K.rechne(zP).laufzeitumsatz.angebot) < 0.005 && zs.angebot < aZ, 'ohne Marge: Laufzeitumsatz wie der Rechenkern, kleiner');
  ok(zs.pruef.some((t) => t === 'gelb zuschlaege Sätze Fremdleistungen weichen vom Standard ab (ohne Marge) ohne Begründung'), 'ohne Marge ohne Begründung: gelb');
  ok(/Wirkung: EBITA −/.test(await pg.textContent('#main table.matrix')) && await pg.$('#main [data-p="saetze.fremd.begruendung"].fehlt') !== null, 'Wirkung und Begründungsfeld in der Matrix');
  await pg.selectOption('select[data-satzart="saetze.fremd"]', 'ohne'); await pg.waitForTimeout(150);
  ok((await st()).pruef.some((t) => /Fremdleistungen weichen vom Standard ab \(ohne Zuschläge, Umlagen 0\)/.test(t)), 'ohne Zuschläge: Hinweis Umlagen 0');
  await pg.selectOption('select[data-satzart="saetze.fremd"]', 'handling'); await pg.waitForTimeout(150);
  ok((await sP()).saetze.fremd.handling === 0.105 && await pg.inputValue('[data-p="saetze.fremd.handling"]') === '10,5', 'Handling vorbelegt: deckt die Umlagen von 9,5 %');
  ok((await pg.$$('#main table.matrix td.satz.abgeleitet')).length === 3, 'Handling: Gewinn, Risiko, Verhandlung abgeleitet');
  await tippe('[data-p="saetze.fremd.handling"]', '5');
  zs = await st();
  ok(zs.pruef.some((t) => /^gelb zuschlaege Fremdleistungen: Handling 5,0 % deckt die Umlagen nicht, Beitrag −/.test(t)), 'Handling 5 %: Unterdeckung gemeldet');
  ok(Math.abs(zs.angebot - K.rechne(await sP()).laufzeitumsatz.angebot) < 0.005, 'Handling: Laufzeitumsatz wie der Rechenkern');
  await tippe('[data-p="saetze.fremd.begruendung"]', 'Durchlaufposten nach Vertrag');
  ok(!(await st()).pruef.some((t) => /Fremdleistungen weichen/.test(t)), 'Begründung nimmt die Abweichung des Blocks heraus');
  await pg.click('#main .ib.jw[data-b="opex"]'); await pg.waitForTimeout(100);
  ok(await pg.$('#main tr.jahre-zeile') !== null, '⋯ öffnet die Sätze je Jahr');
  await tippe('[data-p="saetze.opex.gewinn.2028"]', '0');
  ok(JSON.stringify((await sP()).saetze.opex.gewinn) === '{"2028":0,"2029":0.04,"2030":0.04}', 'je Jahr: ein Jahr gesetzt, die übrigen behalten den bisherigen Satz');
  ok((await pg.textContent('#main table.matrix')).includes('je Jahr'), 'Kennzeichen „je Jahr“ in der Matrix');
  await geh('fremd'); await pg.click('#main tr[data-id="fr-reinigung"]'); await pg.waitForTimeout(120);
  ok(await pg.$('#sa-fr-reinigung') !== null && (await pg.textContent('#main')).includes('Zuschläge'), 'Detail der Position: Abschnitt Zuschläge');
  await pg.selectOption('#sa-fr-reinigung', 'ohneMarge'); await pg.waitForTimeout(150);
  zP = await sP(); zs = await st();
  ok(JSON.stringify(zP.positionen.find((x) => x.id === 'fr-reinigung').saetze) === '{"gewinn":0,"risiko":0,"verhandlung":0}', 'Position ohne Marge');
  ok(zs.pruef.some((t) => t === 'gelb fremd Zuschläge Reinigung weichen vom Kostenblock ab (ohne Marge) ohne Begründung'), 'Position ohne Begründung: gelb bei den Fremdleistungen');
  ok((await pg.textContent('#main tr[data-id="fr-reinigung"]')).includes('ohne Marge'), 'Kennzeichen in der Liste');
  ok(/Wirkung gegenüber dem Kostenblock: EBITA \+/.test(await pg.textContent('#main')), 'Wirkung gegenüber dem Kostenblock (Handling 5 % lag darunter)');
  await geh('zuschlaege');
  const eig = await pg.locator('#main .card', { hasText: 'Eigene Sätze je Kostenposition' }).textContent();
  ok(/Eigene Sätze je Kostenposition/.test(eig) && eig.includes('Reinigung') && eig.includes('fehlt'), 'Übersicht der Positionen mit eigenen Sätzen');
  await pg.evaluate(() => document.activeElement && document.activeElement.blur());
  for (let i = 0; i < 7; i++) { await pg.keyboard.press('Control+z'); await pg.waitForTimeout(100); }
  zP = await sP();
  ok(!zP.saetze.fremd && JSON.stringify(zP.saetze.opex) === '{"gewinn":0.04}' && !zP.positionen.find((x) => x.id === 'fr-reinigung').saetze && (await st()).undo === uZ, 'Strg+Z nimmt alle Zuschlagsänderungen zurück');

  // Implementierung über die laufenden Preise: ohne Zinsen der Vorfinanzierung
  await geh('impl'); await pg.selectOption('#f-implementierung-verrechnung', 'umlage'); await pg.waitForTimeout(150);
  ok(!(await pg.$('#f-implementierung-zinsen')) && !(await pg.textContent('#main')).includes('Vorfinanzierung'), 'Umlage: keine Vorfinanzierungszinsen');

  // Investition: Nutzungsdauer und Verwertung; „Abschreibung bis“ und der Nettoerlös erscheinen nur, wenn sie zählen
  const zeigDetail = async () => { if (!(await pg.$('#main .detail'))) { await pg.click('#main tr.wahl >> nth=0'); await pg.waitForTimeout(150); } };
  await geh('capex'); await zeigDetail();
  const cxFeld = (f) => pg.$('#f-capex-0-' + f), cxAlt = await pg.evaluate(() => window.KALK_TEST.S.R.capex[0].kosten[2028]);
  ok(await cxFeld('bisJahr') && await cxFeld('nutzungsdauer') && await cxFeld('restwert'), 'Investition ohne Nutzungsdauer: Jahre der Abschreibung und Nettoerlös (Restwert gesetzt)');
  await pg.fill('#f-capex-0-nutzungsdauer', '72'); await pg.press('#f-capex-0-nutzungsdauer', 'Tab'); await pg.selectOption('#f-capex-0-verwertung', 'weiter'); await pg.waitForTimeout(200);
  ok(!(await cxFeld('bisJahr')) && await pg.evaluate((a) => { const c = window.KALK_TEST.S.R.capex[0]; return c.fall === 'weiter' && c.monate === 72 && c.kosten[2028] < a; }, cxAlt), 'Weiterverwendung mit 72 Monaten: weniger Wertverzehr im Vertrag');
  const restPruef = async (f) => { await pg.evaluate((x) => window.KALK_TEST.aendere((P) => { const c = P.capex[0]; delete c.restwert; if (x) c.verwertung = x; else delete c.verwertung; }, 'Verwertung'), f); await pg.waitForTimeout(150); return (await st()).pruef.some((t) => /Restbuchwert am Vertragsende/.test(t)); };
  ok(await restPruef('') && !(await restPruef('weiter')), 'Prüfung Restbuchwert: nur solange die Weiterverwendung abgeleitet ist'); for (let i = 0; i < 2; i++) { await pg.keyboard.press('Control+z'); await pg.waitForTimeout(120); }

  // Position: Bezug je Monat, je Jahr, einmalig steht am Feld
  await geh('fremd'); await zeigDetail();
  const bz = await pg.evaluate(() => [...document.querySelectorAll('#main select')].find((x) => /-bezug$/.test(x.id)).id), pi = bz.replace('-bezug', '');
  await pg.selectOption('#' + bz, 'jahr'); await pg.waitForTimeout(150);
  ok(/Menge je Jahr/.test(await pg.textContent('#main .detail')), 'Bezug je Jahr: Menge je Jahr am Feld');
  await pg.selectOption('#' + bz, 'einmalig'); await pg.waitForTimeout(150); await pg.selectOption('#' + pi + '-jahr', '2029'); await pg.waitForTimeout(150);
  ok(await pg.evaluate((i) => { const k = window.KALK_TEST.S.R.positionen[i].kosten; return k[2028] === 0 && k[2029] > 0 && k[2030] === 0; }, +pi.split('-').pop()), 'einmalig 2029: Kosten nur in diesem Jahr');

  // Mindest-GP-Marge: Walkaway darunter braucht die Geschäftsführung; GP steht am Rand
  await geh('projekt'); await pg.fill('#f-gpMindest', '50'); await pg.press('#f-gpMindest', 'Tab'); await pg.waitForTimeout(200);
  ok(await pg.evaluate(() => window.KALK_TEST.S.R.ueberleitung.gpUnterschritten) && /GP Walkaway/.test(await pg.textContent('body')), 'GP-Marge im Walkaway unter dem Mindestwert erkannt');
  for (let i = 0; i < 7; i++) { await pg.keyboard.press('Control+z'); await pg.waitForTimeout(100); }

  // Neue Kalkulation aus dem Prozesszeitentool: ohne Tarif, Preisbausteine werden angelegt
  await pg.click('#dd-datei summary'); await pg.click('#dd-datei [data-act="neu"]'); await pg.waitForTimeout(120);
  if (await pg.evaluate(() => document.querySelector('#dlg').open && !document.querySelector('#ss'))) { await pg.click('#dlg button.prim'); await pg.waitForTimeout(120); }
  const [fc] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('#dlg button.prim')]);   // Schnellstart: Übergabe wählen
  await fc.setFiles(json('pzt-neu.json', PZTU)); await pg.waitForTimeout(150);
  dlg = await pg.textContent('#dlg');
  ok(/die Übernahme legt sie im Tarif an, den Stundenlohn danach unter Schritt 3 Kalender/.test(dlg) && (await pg.$$('#dlg input[data-ue-lg]')).length > 0, 'Ohne Tarif: Lohngruppe im Dialog eintragbar, Hinweis auf Kalender & Lohn');
  await pg.fill('#dlg input[data-ue-lg] >> nth=0', '5'); await pg.press('#dlg input[data-ue-lg] >> nth=0', 'Tab'); await pg.waitForTimeout(80);
  ok(await pg.evaluate((pj) => { const P = window.KALK_TEST.S.P; return P.zeitraum.sop === pj.sop && P.zeitraum.eop === pj.eop && P.kopf.name === pj.name && P.kopf.kunde === pj.kunde; }, PZTU.projekt), 'Neue Kalkulation aus dem Prozesszeitentool: Zeitraum, Name und Kunde aus dem Projekt der Übergabe');
  ok((await pg.$$eval('#dlg [data-ue-pb]', (a) => a.map((e) => e.value))).join() === 'neu,neu,neu', 'Ohne eigene Preisbausteine: Vorschlag, alle anzulegen');
  await pg.click('#dlg button[value="ok"]'); await pg.waitForTimeout(150);
  const Pn = await pg.evaluate(() => window.KALK_TEST.S.P);
  ok(Pn.lohn.tarif[5] === 0 && Pn.personal.some((f) => f.lg === 5), 'Neue Lohngruppe aus dem Dialog im Tarif angelegt und der Funktion zugeordnet');
  ok(Pn.preise.map((x) => x.id).join() === 'pb-we,pb-ko,pb-va' && Pn.personal.every((f) => Pn.verteilung[f.id] && Pn.verteilung[f.id].quelle === 'prozesszeitentool'), 'Preisbausteine angelegt, Verteilung je Funktion vorgeschlagen');
  // Abschnitt N: Bedarf je Funktion, Arbeitszeit je Kopf aus dem Prozesszeitentool, Kalender gilt nur für die übrigen
  // Gewicht von Hand: gilt als eigene Verteilung, die nächste Übernahme überschreibt sie nicht
  await geh('verteilung');
  const vtSel = '#main input[data-p*=".treiber."], #main input[data-p*=".anteile."]', vtId = await pg.$eval(vtSel, (e) => e.getAttribute('data-p').split('.')[1]), herkunft = () => pg.evaluate((k) => window.KALK_TEST.S.P.verteilung[k].quelle || '', vtId);
  const vt0 = await herkunft(); await pg.fill(vtSel, '0,5'); await pg.keyboard.press('Tab'); await pg.waitForTimeout(150);
  ok(vt0 === 'prozesszeitentool' && await herkunft() === '', 'Gewicht von Hand geändert: Verteilung gilt als eigene');
  await pg.keyboard.press('Control+z'); await pg.waitForTimeout(150); ok(await herkunft() === 'prozesszeitentool', 'Strg+Z stellt die Herkunft wieder her');
  await pg.evaluate(() => window.KALK_TEST.aendere((P) => { P.personal.forEach((f) => { if (f.lg === undefined) f.lg = 5; }); }, 'Lohngruppe')); await pg.waitForTimeout(120);
  ok(Pn.personal.every((f) => f.bedarf === 'pzt' && f.arbeitszeit) && await pg.evaluate(() => window.KALK_TEST.S.R.personal.every((x) => x.bedarf === 'pzt' && Object.values(x.jahre).every((z) => z.kalender === 'prozesszeitentool'))),
    'Übernahme: Bedarf „pzt“, produktive Stunden je Kopf aus der Übergabe');
  await geh('personal'); await pg.click('#main tbody tr'); await pg.waitForTimeout(120);
  const iSel = await pg.evaluate(() => window.KALK_TEST.S.P.personal.findIndex((f) => f.id === window.KALK_TEST.S.sel.personal));
  let mt = await pg.textContent('#main');
  ok(iSel >= 0 && await pg.$('#az-box') !== null && mt.includes('Arbeitszeit je Kopf') && mt.includes('aus dem Prozesszeitentool') && mt.includes('Eigenpersonal · aus dem Prozesszeitentool'), 'Detail: Arbeitszeit je Kopf aus dem Prozesszeitentool, Liste nennt den Bedarf');
  ok((await pg.$$eval('#f-personal-' + iSel + '-bedarf option', (o) => o.map((x) => x.value))).join() === ',pzt,brutto,netto,stunden', 'Bedarf: vier Wege zur Wahl (Übernahme nur bei verknüpften Funktionen)');
  await geh('kalender'); ok((await pg.textContent('#kalender-gilt')).includes('Alle Funktionen des eigenen Personals'), 'Kalender: Hinweis, dass er für die Übernahme nicht gilt');
  await geh('projekt'); ok(await pg.$('#f-anlauf-auchPzt') !== null && !(await pg.isChecked('#f-anlauf-auchPzt')), 'Anlauf: Schalter „auch auf die Übernahme“, aus');
  if (await pg.evaluate(() => window.KALK_TEST.S.R.anlauf.aktiv)) ok(await pg.$('#anlauf-ohne') !== null && !(await pg.textContent('#anlauf-karte')).includes('Mehrkosten'), 'Anlauf: ohne Wirkung auf die Übernahme keine Mehrkosten');
  await geh('personal'); await pg.waitForTimeout(120);   // Auswahl bleibt; ein Klick auf die Zeile schlösse das Detail
  const uB = (await st()).undo;
  await pg.selectOption('#f-personal-' + iSel + '-bedarf', 'brutto'); await pg.waitForTimeout(150);
  mt = await pg.textContent('#main');
  ok(await pg.evaluate((i) => { const S = window.KALK_TEST.S, x = S.R.personal.find((r) => r.id === S.P.personal[i].id); return x.bedarf === 'brutto' && Object.values(x.jahre).every((z) => z.kalender === 'kalender'); }, iSel) &&
    await pg.$('#az-box') === null && mt.includes('Brutto-FTE (Köpfe)') && mt.includes('FTE netto je Tag (Gegenprobe)'), 'Bedarf „brutto“: Kalender der Kalkulation, Eingaben Brutto-FTE und Gegenprobe');
  await pg.selectOption('#f-personal-' + iSel + '-bedarf', 'stunden'); await pg.waitForTimeout(150);
  ok((await pg.textContent('#main')).includes('Einsatzstunden je Jahr') && await pg.evaluate(() => window.KALK_TEST.S.R && !window.KALK_TEST.S.R.gesperrt), 'Bedarf „stunden“: Eingabe Einsatzstunden, rechnet mit den Abdeckungsstunden');
  await pg.keyboard.press('Control+z'); await pg.waitForTimeout(120); await pg.keyboard.press('Control+z'); await pg.waitForTimeout(120);
  ok((await st()).undo === uB && await pg.evaluate((i) => window.KALK_TEST.S.P.personal[i].bedarf === 'pzt', iSel), 'Strg+Z: Bedarf wieder Übernahme');
  await pg.click('[data-act="pers-neu"]:not([data-h])'); await pg.waitForTimeout(150);
  ok(await pg.evaluate(() => { const S = window.KALK_TEST.S, f = S.P.personal[S.P.personal.length - 1], x = S.R.personal[S.R.personal.length - 1]; return f.bedarf === 'brutto' && f.fteBrutto === 1 && x.bedarf === 'brutto'; }),
    'Neue Funktion ohne Prozesszeitentool: Bedarf Brutto-FTE (1 Kopf)');
  await pg.keyboard.press('Control+z'); await pg.waitForTimeout(120); await pg.keyboard.press('Control+z'); await pg.waitForTimeout(120);
  await pg.setInputFiles('#file-ue', json('pzt-neu.json', PZTU)); await pg.waitForTimeout(150);
  dlg = await pg.textContent('#dlg');
  ok(dlg.includes('Preisbausteine: alle 3 über ihre Kennung zugeordnet') && dlg.includes('Keine Änderung'), 'Erneut: Preisbausteine eingeklappt, keine Änderung');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(80);
  await pg.setInputFiles('#file-ue', json('pzt-leer.json', Object.assign({}, PZTU, { zeilen: [] }))); await pg.waitForTimeout(150);
  ok((await pg.textContent('#dlg')).includes('Übergabe ist leer') && (await pg.evaluate(() => window.KALK_TEST.S.P.personal.length)) === Pn.personal.length, 'Leere Übergabe: Meldung, verknüpfte Funktionen bleiben');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(80);
  // Beschädigte Übergabe (Liste ohne Liste, Eintrag null): Dialog öffnet, Unlesbares steht als Hinweis
  const PZK = JSON.parse(JSON.stringify(PZTU)); PZK.pbs = 'x'; PZK.zeilen.push(null);
  const perr = []; pg.on('pageerror', (e) => perr.push(e.message));
  await pg.setInputFiles('#file-ue', json('pzt-kaputt.json', PZK)); await pg.waitForTimeout(150);
  dlg = await pg.textContent('#dlg');
  ok(!perr.length && dlg.includes('Übergabe teilweise unlesbar') && dlg.includes('„pbs“ ist keine Liste'), 'Beschädigte Übergabe: kein Skriptfehler, Hinweis im Dialog' + (perr.length ? ' (' + perr[0] + ')' : ''));
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(80);

  // Bewerten und Abgeben (Beispiel neu laden)
  await pg.click('#dd-datei summary'); await pg.click('#dd-datei [data-act="beispiel"]'); await pg.waitForTimeout(150);
  if (await pg.evaluate(() => document.querySelector('#dlg').open)) { await pg.click('#dlg button.prim'); await pg.waitForTimeout(150); }
  ok(Math.abs((await st()).angebot - R.laufzeitumsatz.angebot) < 0.005, 'Beispiel wieder geladen');
  ok(!(await pg.$('#dd-datei [data-act="sd-laden"]')), 'Stammdaten sind abgeschaltet: kein Menüpunkt „Stammdaten laden“');
  ok(await pg.evaluate(() => window.KALK_TEST.FUNKTIONEN.stammdaten === false), 'Schalter Stammdaten aus');
  // Risiko: Monte-Carlo auf Knopfdruck
  await geh('risiko');
  ok((await pg.textContent('#main')).includes('Kipppunkte') && (await pg.$$('#main .tor .seg')).length >= 3, 'Risiko: Kipppunkte und Tornado');
  await pg.click('#main [data-act="mc-rechnen"]'); await pg.waitForFunction(() => window.KALK_TEST.S.mc, null, { timeout: 60000 }); await pg.waitForTimeout(100);
  ok(/Preisuntergrenze je Preisbaustein/.test(await pg.textContent('#main')) && (await pg.evaluate(() => !!(window.KALK_TEST.S.mc && window.KALK_TEST.S.mc.r))), 'Monte-Carlo gerechnet und angezeigt');
  // Varianten: Hebel Mengen −10 %, sichern, Vergleich
  await geh('varianten');
  await tippe('#hb-menge', '-10');
  ok(await pg.evaluate(() => Math.abs(window.KALK_TEST.S.hebel.menge - 0.9) < 1e-9), 'Hebel Mengen −10 % gesetzt');
  await pg.click('#main [data-act="vr-sichern"]'); await pg.waitForTimeout(150);
  const vs = await pg.evaluate(() => window.KALK_TEST.S.P.varianten);
  ok(vs && vs.length === 1 && vs[0].hebel.menge === 0.9 && /Mengen −10/.test(vs[0].name), 'Variante mit Hebel gesichert: ' + (vs && vs[0].name));
  ok((await pg.textContent('#main')).includes('Vergleich') && (await pg.$$('#main [data-act="vr-uebernehmen"]')).length === 1, 'Vergleich mit der Variante');
  ok(Math.abs((await st()).angebot - R.laufzeitumsatz.angebot) < 0.005, 'Variante ändert den Arbeitsstand nicht');
  // Verlustjahre stehen in der Prüfung, auch wenn die Laufzeit Gewinn bringt
  const verlust = () => pg.evaluate(() => { const T = window.KALK_TEST.S, M = T.R.ueberleitung.margeJahr; return { soll: T.R.jahre.filter((j) => M[j].ebita < -0.5).join(', '), ist: T.pruef.filter((c) => /^Verlust in /.test(c.text)).map((c) => c.text.replace(/^Verlust in ([\d, ]+):.*$/, '$1')).join() }; });
  const ver0 = await verlust(); await pg.evaluate(() => window.KALK_TEST.aendere((P) => { const j = window.KALK_TEST.S.R.jahre; P.positionen.push({ id: 'verl', name: 'Verl', block: 'opex', bezug: 'einmalig', jahr: j[j.length - 1], preisMonat: 5e6, menge: 1 }); }, 'Test')); const ver1 = await verlust();
  await pg.evaluate(() => window.KALK_TEST.aendere((P) => { P.positionen = P.positionen.filter((x) => x.id !== 'verl'); }, 'Test'));
  ok(ver0.soll === ver0.ist && ver1.soll && ver1.soll === ver1.ist, 'Verlustjahre in der Prüfung (' + JSON.stringify([ver0, ver1]) + ')');
  // Optionen getrennt vom Angebot (Nr. 92): Tabelle in der Prüfung, Hinweis in der Verteilung
  const optAn = (an) => pg.evaluate((x) => window.KALK_TEST.aendere((P) => { const k = window.KALK_TEST.S.R.kostentraeger.filter((q) => q.imLaufzeitumsatz && !q.auto && q.selbstkosten.gesamt > 0).pop(); const p = x ? P.preise.find((q) => q.id === k.id) : P.preise.find((q) => q.option); if (x) p.option = true; else delete p.option; }, 'Test'), an);
  await optAn(true); await geh('pruefung');
  ok(await pg.evaluate(() => { const t = document.querySelector('#optionen-tabelle'), U = window.KALK_TEST.S.R.ueberleitung; return !!t && t.scrollWidth <= t.parentNode.clientWidth + 1 && U.optionen.selbstkosten > 0; }), 'Prüfung zeigt die Optionen getrennt');
  if (process.env.BILD) await (await pg.$('#optionen-tabelle')).screenshot({ path: process.env.BILD });
  await geh('verteilung'); ok(/in Optionen/.test(await pg.textContent('.luecke')) || /stecken in keinem Preis/.test(await pg.textContent('.luecke')), 'Verteilung nennt Kosten in Optionen');
  await optAn(false); await geh('pruefung'); ok(!(await pg.$('#optionen-tabelle')), 'ohne Option keine Tabelle');
  // Optionszeitraum
  await geh('projekt'); await pg.fill('#f-zeitraum-optionBis', '2032-12-31'); await pg.dispatchEvent('#f-zeitraum-optionBis', 'change'); await pg.waitForTimeout(150);
  ok(await pg.evaluate(() => window.KALK_TEST.S.P.zeitraum.optionBis === '2032-12-31' && window.KALK_TEST.S.R.option && window.KALK_TEST.S.R.option.umsatz > 3e6), 'Optionszeitraum gerechnet');
  ok(Math.abs((await st()).angebot - R.laufzeitumsatz.angebot) < 0.005, 'Option ändert den Laufzeitumsatz nicht');
  await geh('summary');
  const sm = await pg.textContent('#main');
  ok(sm.includes('Optionszeitraum') && sm.includes('FTE') && sm.includes('Regiesätze') === sm.includes('Regiesätze'), 'Management-Summary mit Option und FTE'); ok(sm.includes('Umsatz je Stunde') && !sm.includes('Vollkosten-Stundensatz'), 'Umsatz ÷ Stunden heißt „Umsatz je Stunde“');
  await geh('verteilung'); ok(/Fixanteil/.test(await pg.textContent('#main thead')) && /in ganzen Stellen/.test(await pg.textContent('#main')), 'Verteilung: Fixanteil und Sprung durch ganze Stellen erklärt'); await geh('preisblatt'); ok(/fixer Preisteil/.test(await pg.textContent('#main')), 'Preisblatt: fixer Preisteil');
  // „Zu prüfen“ (Nr. 101): Preise unter der Preisuntergrenze, aber über den Selbstkosten ändern die Stufe nicht; der Risikosatz steht einmal da
  const ug = await pg.evaluate(() => {
    const T = window.KALK_TEST, S = T.S, G = S.P.preisuntergrenze, L = S.R.kostentraeger.filter((k) => k.imLaufzeitumsatz && k.preis && G.selbstkosten[k.id] !== undefined);
    const punkte = () => S.pruef.filter((x) => x.freigabe).map((x) => x.text), satz = () => S.pruef.filter((x) => /^Risikosatz .* reicht/.test(x.text)).length;
    const vor = JSON.parse(JSON.stringify(S.P.risiko && S.P.risiko.vorschlag || null)), aus = { n: L.length, noetig: G.risikosatzNoetig };
    T.aendere((P) => { if (P.risiko) delete P.risiko.vorschlag; P.preisuntergrenze.risikosatzNoetig = 0.5; Object.keys(P.preisuntergrenze.selbstkosten).forEach((id) => { P.preisuntergrenze.preise[id] = 1e6; P.preisuntergrenze.selbstkosten[id] = 0; }); }, 'Test');
    aus.ueber = punkte(); aus.satz = satz();
    T.aendere((P) => { P.preisuntergrenze.selbstkosten[L[0].id] = 1e6; if (vor) P.risiko.vorschlag = vor; }, 'Test'); aus.unter = punkte(); aus.satzMitVorschlag = vor ? satz() : 0; return aus; });
  ok(ug.n > 0 && typeof ug.noetig === 'number', 'Simulation speichert Selbstkosten und nötigen Risikosatz'); ok(!ug.ueber.length && ug.satz === 1 && !ug.satzMitVorschlag, 'Über den Selbstkosten kein Freigabepunkt, Risikosatz einmal ' + JSON.stringify(ug));
  ok(ug.unter.length === 1 && /unter den Selbstkosten/.test(ug.unter[0]), 'Unter den Selbstkosten: Zu prüfen');
  // Einfrieren, Freigabe (vier Augen), Angebot
  await geh('staende');
  // ohne Bearbeiter kein Stand (Nr. 119)
  await pg.fill('#st-titel', 'Runde 1'); await pg.fill('#st-bearb', ''); await pg.click('#main [data-act="st-frieren"]'); await pg.waitForTimeout(100);
  ok(await pg.evaluate(() => !(window.KALK_TEST.S.P.staende || []).length && document.activeElement.id === 'st-bearb'), 'Ohne Bearbeiter wird nicht eingefroren, der Fokus steht im Feld');
  // Menge wahrscheinlich vertippt (Nr. 119)
  const mv = await pg.evaluate(() => {
    const T = window.KALK_TEST, S = T.S, i = S.P.preise.findIndex((p) => p.mengen && typeof p.mengen === 'object'), j = S.R.jahre[1], alt = JSON.parse(JSON.stringify(S.P.preise[i]));
    const L = () => S.pruef.filter((x) => /wahrscheinlich vertippt/.test(x.text) && x.freigabe).map((x) => x.text), setze = (f) => T.aendere((P) => { f(P.preise[i]); }, 'Test');
    const o = { vor: L().length }, m = S.R.jahre.reduce((a, y) => { a[y] = 30000; return a; }, {});
    setze((p) => { p.mengen = Object.assign({}, m); p.abgleich = { werte: { mengen: Object.assign({}, m) } }; }); o.gleich = L().length;
    setze((p) => { p.mengen[j] = 36000; }); o.klein = L().length;
    setze((p) => { p.mengen[j] = 3000030000; }); o.gross = L();
    setze((p) => { p.uebersteuert = { mengen: 'Kunde bestätigt' }; }); o.begruendet = L().length;
    setze((p) => { delete p.uebersteuert; delete p.abgleich; }); o.sprung = L().length;
    T.aendere((P) => { P.preise[i] = alt; }, 'Test'); o.nach = L().length; return o; });
  ok(!mv.vor && !mv.gleich && !mv.klein && mv.gross.length === 1 && /3\.000\.030\.000 statt 30\.000/.test(mv.gross[0]) && !mv.begruendet && mv.sprung === 1 && !mv.nach, 'Menge vertippt: Begründung nötig ' + JSON.stringify(mv));
  // Gleiche Kosten mehrfach (Nr. 123) und Zuschlagswerk nach einer älteren Übernahme (Nr. 122)
  const dz = await pg.evaluate(() => {
    const T = window.KALK_TEST, S = T.S, alt = JSON.stringify(S.P), j = S.R.jahre[0], o = {}, L = (r) => S.pruef.filter((x) => r.test(x.text) && x.freigabe).length, D = /^Wahrscheinlich doppelt/, Z = /^Zuschlagswerk gilt nicht/;
    const neu = (id, name, menge) => ({ id, name, preis: 45, menge, vonJahr: j, bisJahr: j });
    o.vor = L(D); T.aendere((P) => { P.capex = (P.capex || []).concat(neu('dd1', 'Regal', 10), neu('dd2', 'Regal', 20)); }, 'Test'); o.andere = L(D);
    T.aendere((P) => { P.capex.push(Object.assign(neu('dd3', 'regal ', 10), { nutzungsdauer: 36 })); }, 'Test'); o.doppelt = L(D);
    T.aendere((P) => { P.capex[P.capex.length - 1].name = 'Regal Halle 2'; }, 'Test'); o.name = L(D);
    o.zvor = L(Z); T.aendere((P) => { P.zuschlagswerk = { name: 'Test', nachtVon: 14, nachtBis: 22, saetze: { nacht: 0.1 } }; const f = P.personal[0]; ['schichtzuschlag', 'herkunft', 'abgleich', 'schichtmodell'].forEach((k) => delete f[k]); f.pzt = 'tst'; f.bedarf = 'stunden'; }, 'Test'); o.zalt = L(Z);
    T.aendere((P) => { const A = JSON.parse(alt); Object.keys(P).forEach((k) => delete P[k]); Object.assign(P, A); }, 'Test'); o.nach = L(D) + L(Z); return o; });
  ok(!dz.vor && !dz.andere && dz.doppelt === 1 && !dz.name && !dz.zvor && dz.zalt === 1 && !dz.nach, 'Doppelte Kosten und Zuschlagswerk ohne Wirkung brauchen eine Begründung ' + JSON.stringify(dz));
  await pg.fill('#st-titel', 'Runde 1'); await pg.fill('#st-bearb', 'Anna Kalk');
  await pg.click('#main [data-act="st-frieren"]'); await pg.waitForTimeout(150);
  let stv = await pg.evaluate(() => window.KALK_TEST.S.P.staende);
  ok(stv.length === 1 && stv[0].bearbeiter === 'Anna Kalk' && stv[0].stufe, 'Stand eingefroren mit Bearbeiter und Stufe');
  ok((await pg.textContent('#main')).includes('Der Arbeitsstand entspricht „Runde 1“'), 'Arbeitsstand entspricht dem Stand');
  await pg.click('#main [data-act="st-freigeben"]'); await pg.waitForTimeout(100);
  await pg.fill('#fg-durch', ' anna  kalk '); await pg.click('#dlg button.prim'); await pg.waitForTimeout(150);
  ok(/Freigabe nicht möglich/.test(await pg.textContent('#dlg')) && /Vier Augen: anna kalk hat den Stand bearbeitet/.test(await pg.textContent('#dlg')), 'Vier Augen: Bearbeiter kann nicht freigeben');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(80);
  ok(!(await pg.evaluate(() => window.KALK_TEST.S.P.staende[0].freigabe)), 'Keine Freigabe gespeichert');
  await pg.click('#main [data-act="st-freigeben"]'); await pg.waitForTimeout(100);
  ok(/Nicht bestätigt: .*Urlaub/.test(await pg.textContent('#dlg')), 'Freigabe nennt offene Planungsannahmen');
  // Preis unter den Selbstkosten der Simulation (Nr. 101): Stufe „Zu prüfen“, Begründung Pflicht, keine Sperre
  ok(stv[0].stufe === 'pruefen' && /unter den Selbstkosten/.test(stv[0].freigabepunkte.offen.join()) && !stv[0].eingaben.preisuntergrenze, 'Stand: Zu prüfen wegen der Selbstkosten');
  await pg.fill('#fg-durch', 'Bernd Prüf'); await pg.fill('#fg-annahmen', 'gelten bis zur Vergabe'); await pg.click('#dlg button.prim'); await pg.waitForTimeout(150);
  ok(/Begründung angeben/.test(await pg.textContent('#dlg')), 'ohne Begründung keine Freigabe'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(80);
  await pg.click('#main [data-act="st-freigeben"]'); await pg.waitForTimeout(100); await pg.fill('#fg-begruendung', 'Strategischer Preis');
  await pg.fill('#fg-durch', 'Bernd Prüf'); await pg.fill('#fg-annahmen', 'gelten bis zur Vergabe'); await pg.click('#dlg button.prim'); await pg.waitForTimeout(150);
  stv = await pg.evaluate(() => window.KALK_TEST.S.P.staende);
  ok(stv[0].freigabe && stv[0].freigabe.durch === 'Bernd Prüf' && stv[0].freigabe.begruendung === 'Strategischer Preis', 'Zweite Person gibt frei');
  ok((await pg.textContent('#main')).includes('freigegeben'), 'Stand als freigegeben angezeigt');
  ok(!(await st()).pruef.some((t) => /^rot/.test(t)), 'Keine rote Prüfung nach der Freigabe');
  await geh('angebot');
  const an = await pg.textContent('#main');
  ok(an.includes('freigegeben von Bernd Prüf') && an.includes('16,41 €'), 'Preisanlage aus dem freigegebenen Stand mit Vermerk und Preisen');
  const [dla] = await Promise.all([pg.waitForEvent('download'), pg.click('#main [data-act="csv-angebot"]')]);
  ok(/\.csv$/.test(dla.suggestedFilename()), 'Preisanlage als CSV: ' + dla.suggestedFilename());
  // Änderung nach der Freigabe: Hinweis
  await geh('zuschlaege'); await tippe('[data-p="saetze.standard.gewinn"]', '7');
  ok((await st()).pruef.some((t) => /^info .*freigegeben/i.test(t)), 'Hinweis: Arbeitsstand weicht vom freigegebenen Stand ab');
  await geh('staende'); await pg.selectOption('#f-ergebnis-status', 'gewonnen'); await pg.waitForTimeout(120);
  ok(await pg.evaluate(() => window.KALK_TEST.S.P.ergebnis.status === 'gewonnen'), 'Ausgang erfasst');

  // Schmales Fenster: nichts läuft seitlich heraus
  for (const w of [1280, 1024, 390]) {
    await pg.setViewportSize({ width: w, height: 860 });
    for (const v of ['zuschlaege', 'risiko', 'varianten', 'staende', 'angebot', 'summary']) { await geh(v); await pg.waitForTimeout(60); const breit = await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth ? [...document.querySelectorAll('#main *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).slice(0, 3).map((e) => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().right)).join(', ') + ' / ' + document.documentElement.scrollWidth : ''); ok(!breit, 'Kein seitliches Scrollen bei ' + w + ' px in ' + v + (breit ? ': ' + breit : '')); }
  }

  // Import Preisbausteine & Mengen (ENTSCHEIDUNGEN Nr. 44): Einfügen, Zuordnung, Fehlerzeilen, Ergänzen, Rückgängig; CSV in Windows-1252
  {
    const c3 = await browser.newContext({ viewport: { width: 1440, height: 900 } }), p3 = await c3.newPage();
    p3.on('pageerror', (e) => fehler.push('Import: ' + e.message));
    await p3.addInitScript(() => { window.KALK_TEST = {}; localStorage.clear(); localStorage.setItem('kalk-stufe', 'voll'); });
    await p3.goto(URL);
    await p3.click('#main [data-act="beispiel"]'); await p3.waitForTimeout(150);
    await p3.evaluate(() => { location.hash = '#/preise'; window.dispatchEvent(new PopStateEvent('popstate')); }); await p3.waitForTimeout(80);
    const P0 = await p3.evaluate(() => JSON.stringify(window.KALK_TEST.S.P));
    await p3.click('#main [data-act="pb-import"]'); await p3.waitForTimeout(80);
    ok(await p3.evaluate(() => document.activeElement && document.activeElement.id === 'imp-text'), 'Import: Fokus im Einfügefeld');
    await p3.fill('#imp-text', 'Leistung\tME\tBemerkung\tJahr 1\t2029\nKommission Position\tPos.\tx\t320.000\t\nRetouren\tStück\t\t1.000\t1.100\nKaputt\tStück\t\tviel\t');
    await p3.waitForTimeout(350);
    let d = await p3.textContent('#dlg');
    ok(/1 neu/.test(d) && /1 aktualisiert/.test(d) && /1 Fehlerzeile/.test(d) && /Zeile 4: Kaputt: Menge 2028 „viel“ ist keine Zahl/.test(d), 'Import: Vorschau zählt und nennt die Fehlerzeile');
    ok(await p3.$eval('#dlg [data-imp-sp="3"]', (e) => e.value) === 'j2028' && await p3.$eval('#dlg [data-imp-sp="2"]', (e) => e.value) === '', 'Import: „Jahr 1“ = 2028, unbekannte Spalte nicht übernommen');
    await p3.selectOption('#dlg [data-imp-sp="1"]', ''); await p3.waitForTimeout(60);
    ok(!/Pos\./.test(await p3.textContent('#dlg table.imp-vorschau')), 'Import: Zuordnung im Dialog wirkt auf die Vorschau');
    await p3.selectOption('#dlg [data-imp-sp="1"]', 'einheit'); await p3.waitForTimeout(60);
    await p3.click('#dlg #imp-ok'); await p3.waitForTimeout(150);
    let P = await p3.evaluate(() => window.KALK_TEST.S.P);
    const kom = P.preise.find((x) => x.name === 'Kommission Position'), ret = P.preise.find((x) => x.name === 'Retouren');
    ok(kom.id === 'pb2' && kom.mengen[2028] === 320000 && kom.mengen[2029] === 310000 && kom.einheit === 'Pos.', 'Import: gleichnamiger Baustein aktualisiert, übrige Jahre bleiben');
    ok(ret && ret.mengen[2029] === 1100 && P.preise.length === 4, 'Import: neuer Baustein angehängt');
    ok(/Import: 1 neu, 1 aktualisiert, 1 Fehlerzeile ausgelassen/.test(await p3.textContent('#toast')), 'Import: Meldung mit Rückgängig-Hinweis');
    await p3.keyboard.press('Control+z'); await p3.waitForTimeout(100);
    ok(await p3.evaluate(() => JSON.stringify(window.KALK_TEST.S.P)) === P0, 'Import: ein Rückgängig nimmt den ganzen Import zurück');
    // CSV aus Excel (Windows-1252, Semikolon), Ersetzen
    await p3.click('#main [data-act="pb-import"]'); await p3.waitForTimeout(80);
    await p3.setInputFiles('#imp-datei', { name: 'mengen.csv', mimeType: 'text/csv', buffer: Buffer.from('Bezeichnung;Abrechnung;2028\nWareneingang Palette;Stück;41000\nGebühr;pauschal;1\n', 'latin1') });
    await p3.waitForTimeout(250);
    await p3.check('#dlg input[name="imp-modus"][value="ersetzen"]'); await p3.waitForTimeout(60);
    d = await p3.textContent('#dlg');
    ok(/mengen\.csv/.test(d) && /2 entfernt/.test(d) && /Kommission Position/.test(d) && /Gebühr/.test(d), 'Import: CSV in Windows-1252, Ersetzen nennt die entfernten Bausteine');
    await p3.click('#dlg #imp-ok'); await p3.waitForTimeout(150);
    P = await p3.evaluate(() => window.KALK_TEST.S.P);
    ok(P.preise.map((x) => x.name).join('|') === 'Wareneingang Palette|Gebühr' && P.preise[1].art === 'einmal', 'Import: Ersetzen übernimmt nur die Liste, Abrechnungsart erkannt');
    ok(!Object.values(P.verteilung || {}).some((v) => v.anteile && (v.anteile.pb2 !== undefined || v.anteile.pb3 !== undefined)), 'Import: Anteile entfernter Bausteine aus der Verteilung genommen');
    await c3.close();
  }

  // Hilfsrechnung Schichtplan (ENTSCHEIDUNGEN Abschnitt O): Land, Feiertage, Zuschlagswerk im Rahmen; Schichten je Funktion, Übernahme, Abweichung
  {
    const c4 = await browser.newContext({ viewport: { width: 1366, height: 900 } }), p4 = await c4.newPage();
    p4.on('pageerror', (e) => fehler.push('Schichtplan: ' + e.message));
    await p4.addInitScript(() => { window.KALK_TEST = {}; localStorage.clear(); localStorage.setItem('kalk-stufe', 'voll'); });
    await p4.goto(URL);
    await p4.click('#main [data-act="beispiel"]'); await p4.waitForTimeout(150);
    const g4 = async (v) => { await p4.evaluate((v) => { location.hash = '#/' + v; window.dispatchEvent(new PopStateEvent('popstate')); }, v); await p4.waitForTimeout(80); };
    const ein = async (sel, w) => { await p4.fill(sel, w); await p4.press(sel, 'Enter'); await p4.waitForTimeout(100); };
    await g4('kalender');
    ok(/Kein Zuschlagswerk gewählt/.test(await p4.textContent('#land-karte')), 'Rahmen: ohne Wahl kein Zuschlagswerk, auch nicht für Deutschland');
    await ein('[data-p="kalender.land"]', 'DE'); await p4.selectOption('[data-p="kalender.region"]', 'NW'); await p4.waitForTimeout(100);
    await p4.click('[data-act="kal-feiertage"]'); await p4.waitForTimeout(100);
    await p4.click('[data-act="zw-vorlage"]'); await p4.waitForTimeout(100);
    let P4 = await p4.evaluate(() => window.KALK_TEST.S.P);
    ok(P4.kalender.feiertage[2029] === 11 && P4.zuschlagswerk && P4.zuschlagswerk.saetze.nacht === 0.3, 'Rahmen: Feiertage aus DE-NW, Vorlage IG BAU übernommen');
    const i4 = P4.personal.findIndex((f) => f.herkunft !== 'fremd'), id4 = P4.personal[i4].id;
    await p4.evaluate((id) => { window.KALK_TEST.S.sel.personal = id; }, id4); await g4('personal');
    await p4.click('#sh-box summary'); await p4.click('#sh-box [data-act="sh-vorlage"][data-v="s3"]'); await p4.waitForTimeout(120);
    ok(await p4.locator('#sh-box [data-p$=".koepfe"]').count() === 3, 'Hilfsrechnung: Vorlage drei Schichten eingesetzt');
    await ein('#sh-box [data-p$="schichten.0.bis"]', '15:30');
    await ein('#sh-box [data-p$="schichten.0.koepfe"]', '4');
    ok(/190,0/.test(await p4.textContent('#sh-box tbody tr:first-child')), 'Hilfsrechnung: 9,5-h-Schicht Mo–Fr mit 4 Köpfen = 190 h je Woche');
    const erw = await p4.evaluate((i) => { const S = window.KALK_TEST.S, f = S.P.personal[i], k = S.P.kalender; return window.PZKALKSCHICHT.rechne(f.hilfsrechnung, { jahre: Object.keys(S.R.monate).map(Number), land: k.land, region: k.region, zuschlagswerk: S.P.zuschlagswerk, von: S.P.zeitraum.sop, bis: S.P.zeitraum.eop }); }, i4);
    const u0 = await p4.evaluate(() => window.KALK_TEST.S.undo.length);
    await p4.click('#sh-box [data-act="sh-uebernehmen"]'); await p4.waitForTimeout(150);
    const f4 = await p4.evaluate((i) => window.KALK_TEST.S.P.personal[i], i4), j4 = Object.keys(erw.jahre)[0];
    ok(f4.bedarf === 'stunden' && Math.abs(f4.stunden[j4] - erw.jahre[j4].stunden) < 0.1 && Math.abs(f4.schichtzuschlag[j4] - erw.jahre[j4].zuschlag) < 1e-6 && f4.schichtzuschlagSteuerfrei[j4] > 0 && f4.hilfsrechnung.uebernommen,
      'Übernahme: Bedarf aus Einsatzstunden, Stunden, Schichtzuschlag und steuerfreier Teil je Jahr');
    ok(await p4.evaluate(() => window.KALK_TEST.S.undo.length) === u0 + 1, 'Übernahme ist ein Rückgängig-Schritt');
    ok(!(await p4.$('#sh-abweichung')), 'nach der Übernahme keine Abweichung');
    await ein('#sh-box [data-p$="schichten.2.koepfe"]', '3');
    ok(!!(await p4.$('#sh-abweichung')), 'geänderter Schichtplan: Abweichung am Kasten');
    await g4('pruefung');
    ok(/weichen von der übernommenen Hilfsrechnung Schichtplan ab/.test(await p4.textContent('#main')), 'geänderter Schichtplan: Hinweis in den Prüfungen');
    await c4.close();
  }

  // Jahreseingabe: Stufe 1 Pfeiltasten in Verlaufszeilen, Stufe 2 ab sechs Jahren nur Startjahr und Änderungen
  {
    const c5 = await browser.newContext({ viewport: { width: 1366, height: 900 } }), p5 = await c5.newPage();
    p5.on('pageerror', (e) => fehler.push('Jahreseingabe: ' + e.message));
    await p5.addInitScript(() => { window.KALK_TEST = {}; localStorage.clear(); localStorage.setItem('kalk-stufe', 'voll'); });
    await p5.goto(URL);
    await p5.click('#main [data-act="beispiel"]'); await p5.waitForTimeout(150);
    const g5 = async (v) => { await p5.evaluate((v) => { location.hash = '#/' + v; window.dispatchEvent(new PopStateEvent('popstate')); }, v); await p5.waitForTimeout(80); };
    const fokus = () => p5.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-p'));
    await g5('kalender');
    await p5.focus('[data-p="kalender.feiertage.2028"]'); await p5.keyboard.press('End'); await p5.keyboard.press('ArrowRight'); await p5.waitForTimeout(60);
    ok(await fokus() === 'kalender.feiertage.2029', 'Verlauf: → am Ende der Eingabe springt ins Folgejahr');
    await p5.keyboard.press('ArrowDown'); await p5.waitForTimeout(60);
    ok(await fokus() === 'kalender.inflation.2029', 'Verlauf: ↓ springt ins selbe Jahr der Zeile darunter');
    await p5.keyboard.press('Home'); await p5.keyboard.press('ArrowLeft'); await p5.waitForTimeout(60);
    ok(await fokus() === 'kalender.inflation.2028', 'Verlauf: ← am Anfang der Eingabe springt ins Vorjahr');
    await p5.keyboard.type('4'); await p5.keyboard.press('ArrowUp'); await p5.waitForTimeout(150);
    ok(await fokus() === 'kalender.feiertage.2028' && await p5.evaluate(() => window.KALK_TEST.S.P.kalender.inflation[2028] === 0.04), 'Verlauf: ↑ übernimmt die Eingabe und springt in die Zeile darüber');
    ok(!(await p5.$('.vl-knopf')), 'drei Jahre: alle Jahre sichtbar, kein Umschalter');
    await g5('projekt');
    await p5.fill('[data-p="zeitraum.eop"]', '2037-12-31'); await p5.dispatchEvent('[data-p="zeitraum.eop"]', 'change'); await p5.waitForTimeout(150);
    await g5('kalender');
    ok(await p5.locator('input[data-vl="kalender.feiertage"]').count() === 3 && /7 wie Vorjahr/.test(await p5.textContent('.vl-knopf[data-vlp="kalender.feiertage"]')), 'zehn Jahre: nur Startjahr und Änderungen, Rest „wie Vorjahr“');
    await p5.click('.vl-knopf[data-vlp="kalender.feiertage"]'); await p5.waitForTimeout(150);
    ok(await p5.locator('input[data-vl="kalender.feiertage"]').count() === 10 && await fokus() === 'kalender.feiertage.2031', '„⋯ alle Jahre“ zeigt alle zehn und setzt den Fokus ins erste leere Jahr');
    await p5.click('.vl-knopf[data-vlp="kalender.feiertage"]'); await p5.waitForTimeout(150);
    ok(await p5.locator('input[data-vl="kalender.feiertage"]').count() === 3, '„nur Änderungen“ klappt wieder zu');
    await c5.close();
  }

  // Stammdaten eingeschaltet (nur im Test): Menü, Dialog, Mietnebenkosten
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 860 } }), pg2 = await ctx2.newPage();
  pg2.on('pageerror', (e) => fehler.push('Stammdaten: ' + e.message));
  await pg2.addInitScript(() => { window.KALK_TEST = { stammdaten: true }; localStorage.clear(); localStorage.setItem('kalk-stufe', 'voll'); });
  await pg2.goto(URL);
  ok(!!(await pg2.$('#dd-datei [data-act="sd-laden"]')) && !!(await pg2.$('#dd-datei [data-act="sd-vorlage"]')), 'Schalter an: Menüpunkte Stammdaten');
  await pg2.click('#main [data-act="beispiel"]'); await pg2.waitForTimeout(150);
  const SDD = { format: 'calc-stammdaten', formatVersion: 1, gesellschaft: { id: 'g1', name: 'Gesellschaft 1' }, stand: '2027-01', zielmarge: 0.07, kalender: { krankheit: 14 },
    mietnebenkosten: [{ name: 'Heizkosten', satz: 0.3 }, { name: 'Grundsteuer', satz: 0.25 }] };
  await pg2.evaluate((t) => window.KALK_TEST.stammLaden(t, 'sd.json'), JSON.stringify(SDD)); await pg2.waitForTimeout(100);
  ok(/Stammdaten anwenden/.test(await pg2.textContent('#dlg')) && /weichen im Projekt ab/.test(await pg2.textContent('#dlg')), 'Dialog Stammdaten anwenden mit Abweichungen');
  await pg2.click('#dlg button:has-text("Alle überschreiben")'); await pg2.waitForTimeout(150);
  ok(await pg2.evaluate(() => { const P = window.KALK_TEST.S.P; return P.zielmarge === 0.07 && P.kalender.krankheit === 14 && P.stammdatenStand === 'Gesellschaft 1 2027-01'; }), 'Stammdaten überschreiben Zielmarge und Krankheitstage, Stand vermerkt');
  await pg2.evaluate(() => { location.hash = '#/miete'; window.dispatchEvent(new PopStateEvent('popstate')); }); await pg2.waitForTimeout(80);
  ok((await pg2.textContent('#main')).includes('0,55 €/m² und Monat'), 'Mietnebenkosten aus dem Referenzsatz');
  await pg2.fill('#sd-flaeche', '1000'); await pg2.click('#main [data-act="sd-nebenkosten"]'); await pg2.waitForTimeout(150);
  ok(await pg2.evaluate(() => window.KALK_TEST.S.P.positionen.some((x) => /^mi-nebenkosten-/.test(x.id))), 'Mietnebenkosten als Position angelegt');
  await ctx2.close();

  // Geräte aus dem Prozesszeitentool 3: Abschnitt im Dialog, Beschaffung je Gerät; neben dem Lagerplaner kein zweiter Eintrag
  await pg.setInputFiles('#file-open', { name: 'referenzfall-a.calc.json', mimeType: 'application/json', buffer: Buffer.from(datei) }); await pg.waitForTimeout(150);
  if (await pg.evaluate(() => document.querySelector('#dlg').open)) { await pg.click('#dlg button.prim'); await pg.waitForTimeout(150); }
  await pg.setInputFiles('#file-ue', json('geraete.pzt-uebergabe.json', PZTG)); await pg.waitForTimeout(150);
  dlg = await pg.textContent('#dlg');
  ok((await pg.$$('#dlg [data-ue-geraete] [data-ue-g]')).length === 2 && /Schubmaststapler5 bis 8 Geräte/.test(dlg) && /Handscanner7 bis 8 Geräte/.test(dlg), 'Dialog: Abschnitt Geräte mit Anzahl je Gerät');
  ok(await pg.$eval('#dlg [data-ue-g="eq-stapler"]', (e) => e.value) === 'z:cx-ffz' && !!(await pg.$('#dlg [data-ue-geraete] .chip.pzt')) && await pg.$eval('#dlg [data-ue-g="eq-scanner"]', (e) => e.value) === 'leasing', 'Gleicher Name: die bestehende Investition Schubmaststapler ist vorgeschlagen; der Handscanner wird Leasingposition');
  ok(await pg.$$eval('#dlg [data-ue-g="eq-stapler"] option', (os) => os.map((o) => o.textContent)).then((t) => t.includes('bestehend: Leasing Stapler') && !t.includes('bestehend: Strom')), 'Auswahl nennt bestehende Leasingpositionen und Investitionen, keine Verbräuche');
  ok(/Handscanner: Leasingrate oder Miete je Gerät und Monat fehlt/.test(dlg), 'der fehlende Preis ist genannt');
  await pg.focus('#dlg [data-ue-g="eq-stapler"]'); await pg.selectOption('#dlg [data-ue-g="eq-stapler"]', 'kauf'); await pg.waitForTimeout(80);
  dlg = await pg.textContent('#dlg');
  ok(await pg.evaluate(() => document.activeElement.getAttribute('data-ue-g')) === 'eq-stapler' && /Kaufpreis je Gerät fehlt/.test(dlg) && /Kauf mit dem Höchstwert 8/.test(dlg) && /Schubmaststapler \(Investition\)/.test(dlg), 'Kauf gewählt: Fokus bleibt, Vorschau zeigt die Investition mit dem Höchstwert');
  for (let k = 0; k < (await pg.$$('#dlg input[data-ue-lg]')).length; k++) { await pg.fill('#dlg input[data-ue-lg] >> nth=' + k, '6'); await pg.press('#dlg input[data-ue-lg] >> nth=' + k, 'Tab'); await pg.waitForTimeout(60); }
  await pg.click('#dlg button[value="ok"]'); await pg.waitForTimeout(200);
  let ger = await pg.evaluate(() => { const P = window.KALK_TEST.S.P; return { cx: P.capex.filter((x) => x.pzt).map((x) => [x.pzt, x.menge]), po: P.positionen.filter((x) => x.pzt).map((x) => [x.pzt, x.menge, x.block, x.art]), vt: P.capex.concat(P.positionen).filter((x) => x.pzt).every((x) => P.verteilung && P.verteilung[x.id]), gesperrt: !!window.KALK_TEST.S.R.gesperrt }; });
  ok(JSON.stringify(ger.cx) === '[["eq-stapler",8]]' && ger.po.length === 1 && ger.po[0][0] === 'eq-scanner' && ger.po[0][1][2029] === 8 && ger.po[0][2] === 'opex' && ger.po[0][3] === 'leasing' && ger.vt && !ger.gesperrt, 'Übernommen: Stapler als Investition (8), Scanner als Leasingposition je Jahr, beide mit Verteilung; der Kern rechnet');
  ok(/Schubmaststapler/.test(await pg.textContent('#main')) && (await pg.$$('#main .chip.pzt')).length > 0, 'Übernahme & Abgleich nennt die Geräte mit Herkunft Prozesszeitentool');
  // Lagerplaner liefert denselben Fahrzeugtyp: ein Eintrag, Typ vom Lagerplaner, Anzahl weiter aus dem Prozesszeitentool (Nr. 54)
  await pg.setInputFiles('#file-ue', json('lager-geraete.json', LPU)); await pg.waitForTimeout(150);
  dlg = await pg.textContent('#dlg');
  ok(/mit dem Fahrzeugtyp des Lagerplaners verbunden; die Anzahl führt weiter das Prozesszeitentool/.test(dlg) && /Der Lagerplaner nennt 2, die Anzahl führt das Prozesszeitentool \(8\)/.test(dlg), 'Lagerplaner danach: Hinweis auf die Verbindung und auf die abweichende Anzahl');
  await pg.click('#dlg button[value="ok"]'); await pg.waitForTimeout(200);
  ger = await pg.evaluate(() => { const L = window.KALK_TEST.S.P.capex.concat(window.KALK_TEST.S.P.positionen), st = L.filter((x) => x.lp === 'ffz-schubmast'); return { pzt: L.filter((x) => x.pzt).map((x) => x.pzt).sort(), lp: st.length, stPzt: st[0] && st[0].pzt, menge: st[0] && (typeof st[0].menge === 'object' ? Math.max(...Object.values(st[0].menge)) : st[0].menge) }; });
  ok(JSON.stringify(ger.pzt) === '["eq-scanner","eq-stapler"]' && ger.lp === 1 && ger.stPzt === 'eq-stapler' && ger.menge === 8, 'kein doppelter Schubmaststapler: ein Eintrag mit beiden Verknüpfungen, die Anzahl 8 bleibt');
  await pg.setInputFiles('#file-ue', json('geraete.pzt-uebergabe.json', PZTG)); await pg.waitForTimeout(150);
  dlg = await pg.textContent('#dlg');
  ok(!(await pg.$('#dlg [data-ue-g="eq-stapler"]')) && /Typ aus dem Lagerplaner/.test(await pg.textContent('#dlg [data-ue-geraete] .chip.lp')) && await pg.$eval('#dlg [data-ue-g="eq-scanner"]', (e) => e.value) === 'leasing', 'erneut aus dem Prozesszeitentool: Stapler ohne Wahl der Beschaffung (Typ aus dem Lagerplaner), der Scanner bleibt wählbar');
  await pg.click('#dlg button[value="abbrechen"]'); await pg.waitForTimeout(80);
  // Beschaffung in der Kalkulation wechseln (Nr. 55): Kauf → Leasing, Verknüpfungen bleiben, Rückgängig
  const stId = await pg.evaluate(() => { const S = window.KALK_TEST.S, x = S.P.capex.find((e) => e.lp === 'ffz-schubmast'); S.sel.capex = x.id; location.hash = '#/capex'; window.dispatchEvent(new PopStateEvent('popstate')); return x.id; });
  await pg.waitForTimeout(120);
  ok(/Leasing statt Kauf/.test(await pg.textContent('#main .detail button[data-act="bs-wechsel"]')) && !!(await pg.getAttribute('#main .detail button[data-act="bs-wechsel"]', 'data-tip')), 'Detail der Investition: Knopf „Leasing statt Kauf“ mit Tooltip');
  await pg.click('#main .detail button[data-act="bs-wechsel"]'); await pg.waitForTimeout(150);
  ger = await pg.evaluate((id) => { const S = window.KALK_TEST.S, c = S.P.positionen.find((e) => e.id === id); return { view: S.view, c: c && [c.menge, c.lp, c.pzt, c.art, c.preisMonat], cx: (S.P.capex || []).some((e) => e.id === id), knopf: (document.querySelector('#main .detail button[data-act="bs-wechsel"]') || {}).textContent }; }, stId);
  ok(ger.view === 'opex' && JSON.stringify(ger.c) === '[8,"ffz-schubmast","eq-stapler","leasing",null]' && !ger.cx && /Kauf statt Leasing/.test(ger.knopf), 'Leasing statt Kauf: Leasingposition, Verknüpfungen bleiben, Ansicht folgt (' + JSON.stringify(ger) + ')');
  await pg.keyboard.press('Control+z'); await pg.waitForTimeout(150);
  ok(await pg.evaluate((id) => !window.KALK_TEST.S.P.positionen.some((e) => e.id === id) && window.KALK_TEST.S.P.capex.some((e) => e.id === id), stId), 'Wechsel der Beschaffung ist rückgängig zu machen');
  const ohneGeraet = await pg.evaluate(() => { const S = window.KALK_TEST.S, x = S.P.positionen.find((e) => !e.pzt && !e.lp && e.block === 'opex'); if (!x) return true; S.sel.opex = x.id; location.hash = '#/opex'; window.dispatchEvent(new PopStateEvent('popstate')); return null; });
  if (ohneGeraet === null) { await pg.waitForTimeout(100); ok(!(await pg.$('#main .detail button[data-act="bs-wechsel"]')), 'Position ohne Gerät: kein Knopf zum Wechsel'); }

  // Pause aus dem Prozesszeitentool (Nr. 58): Pausenstunden kommen mit der Übergabe ohne Tarif, die Bezahlung regelt Kalender, Lohn & Schicht
  await pg.setInputFiles('#file-open', { name: 'referenzfall-a.calc.json', mimeType: 'application/json', buffer: Buffer.from(datei) }); await pg.waitForTimeout(150);
  if (await pg.evaluate(() => document.querySelector('#dlg').open)) { await pg.click('#dlg button.prim'); await pg.waitForTimeout(150); }
  await pg.setInputFiles('#file-ue', json('pause.pzt-uebergabe.json', PZTP)); await pg.waitForTimeout(150);
  dlg = await pg.textContent('#dlg');
  ok(/Pause: Das Prozesszeitentool plant 30 Minuten Pause je Schicht \(gemeinsame Pause, die Arbeit ruht\)/.test(dlg) && /Die Pause ist in der Kalkulation unbezahlt/.test(dlg), 'Dialog der Übernahme nennt die Pause der Planung und ihre Behandlung');
  for (let k = 0; k < (await pg.$$('#dlg input[data-ue-lg]')).length; k++) { await pg.fill('#dlg input[data-ue-lg] >> nth=' + k, '6'); await pg.press('#dlg input[data-ue-lg] >> nth=' + k, 'Tab'); await pg.waitForTimeout(60); }
  await pg.click('#dlg button[value="ok"]'); await pg.waitForTimeout(200);
  const pausePers = () => pg.evaluate(() => { const S = window.KALK_TEST.S, f = S.P.personal.find((x) => x.pzt && x.pausenStunden), r = f && S.R.personal.find((x) => x.id === f.id), j = S.R.jahre[0];
    return f && r ? { id: f.id, n: S.P.personal.filter((x) => x.pzt && x.pausenStunden).length, hP: f.pausenStunden[j], hA: f.stunden[j], kosten: r.kosten[j], brutto: r.jahre[j].fteBrutto, quote: r.jahre[j].pausenQuote, art: (S.P.lohn || {}).pause, gesperrt: !!S.R.gesperrt } : null; });
  const pp0 = await pausePers();
  ok(pp0 && pp0.n === 3 && pp0.hP > 0 && pp0.quote === 0 && !pp0.gesperrt, 'übernommen: drei Funktionen mit Pausenstunden, Pause zunächst unbezahlt ' + JSON.stringify(pp0));
  await geh('kalender');
  ok(await pg.$eval('#f-lohn-pause', (e) => e.value) === 'unbezahlt' && /Planung im Prozesszeitentool mit 30 Minuten Pause je Schicht, gemeinsam genommen/.test(await pg.textContent('#pause-hinweis')) && /Die Wahl wirkt auf 3 Funktionen/.test(await pg.textContent('#pause-hinweis')),
    'Kalender, Lohn & Schicht: Auswahl „Pause“ mit Erklärung und Wirkung');
  await pg.selectOption('#f-lohn-pause', 'bezahlt'); await pg.waitForTimeout(150);
  const pp1 = await pausePers();
  ok(pp1.art === 'bezahlt' && Math.abs(pp1.quote - pp0.hP / pp0.hA) < 1e-12 && Math.abs(pp1.brutto - pp0.brutto) < 1e-12 && Math.abs(pp1.kosten / pp0.kosten - (1 + pp1.quote)) < 1e-9,
    'bezahlte Pause: Kosten steigen um Pause ÷ Arbeit, die Brutto-FTE bleiben (' + (pp1.quote * 100).toFixed(2) + ' %)');
  await pg.evaluate((id) => { window.KALK_TEST.S.sel.personal = id; location.hash = '#/personal'; window.dispatchEvent(new PopStateEvent('popstate')); }, pp1.id); await pg.waitForTimeout(150);
  const rwPause = await pg.textContent('#main .detail');
  ok(/bezahlte Pause/.test(rwPause) && /Pause bezahlt mit Schichtzuschlag: [\d.]+ h Pause ÷ [\d.]+ h Arbeit = 6,25 % je Arbeitsstunde/.test(rwPause), 'Rechenweg der Funktion nennt die bezahlte Pause');
  await geh('kalender'); await pg.selectOption('#f-lohn-pause', 'unbezahlt'); await pg.waitForTimeout(150);
  ok(Math.abs((await pausePers()).kosten - pp0.kosten) < 1e-6, 'zurück auf unbezahlt: Kosten wie zuvor');

  ok(!fehler.length, 'Keine Fehler in der Konsole: ' + fehler.join(' | '));
  await browser.close();
  console.log('Oberflächentest: ' + n + ' Prüfungen bestanden (Laufzeitumsatz ' + de(R.laufzeitumsatz.angebot) + ' €)');
})().catch((e) => { console.error(e); process.exit(1); });
